// Track geometry: a closed Catmull-Rom spline through the control points,
// sampled into a dense polyline with cumulative distances, plus the queries
// the cars and the renderer need (nearest point, point at distance, heading).

import { CONTROL_POINTS, GAME } from './config.js';

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y: 0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
  };
}

export class Track {
  constructor() {
    const pts = CONTROL_POINTS;
    const n = pts.length;
    const samples = [];
    const SEGMENTS = 26; // samples per control span
    for (let i = 0; i < n; i++) {
      const p0 = pts[(i - 1 + n) % n];
      const p1 = pts[i];
      const p2 = pts[(i + 1) % n];
      const p3 = pts[(i + 2) % n];
      for (let j = 0; j < SEGMENTS; j++) {
        samples.push(catmullRom(p0, p1, p2, p3, j / SEGMENTS));
      }
    }
    this.points = samples;
    this.count = samples.length;
    // Cumulative distance along the loop.
    this.dist = new Float64Array(this.count + 1);
    let total = 0;
    for (let i = 0; i < this.count; i++) {
      const a = samples[i];
      const b = samples[(i + 1) % this.count];
      total += Math.hypot(b.x - a.x, b.y - a.y);
      this.dist[i + 1] = total;
    }
    this.length = total;
    // Bounding box, for the minimap and camera clamps.
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of samples) {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
    this.bounds = { minX, minY, maxX, maxY };
    // Checkpoint distances: quarter, half, three-quarter of the loop.
    this.checkpointDistances = [0.25, 0.5, 0.75].map((f) => f * total);
  }

  // Point + heading at arc distance s (wraps around the loop).
  pointAt(s) {
    const L = this.length;
    let d = ((s % L) + L) % L;
    // Binary search the cumulative table.
    let lo = 0, hi = this.count;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.dist[mid + 1] < d) lo = mid + 1;
      else hi = mid;
    }
    const i = Math.min(lo, this.count - 1);
    const a = this.points[i];
    const b = this.points[(i + 1) % this.count];
    const segLen = this.dist[i + 1] - this.dist[i] || 1;
    const t = Math.min(1, Math.max(0, (d - this.dist[i]) / segLen));
    return {
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
      angle: Math.atan2(b.y - a.y, b.x - a.x),
    };
  }

  // Nearest sample to (x, y): arc distance s and signed lateral offset.
  // Positive lateral offset is to the left of the direction of travel.
  nearest(x, y) {
    let best = 0;
    let bestD2 = Infinity;
    const pts = this.points;
    for (let i = 0; i < this.count; i++) {
      const dx = pts[i].x - x;
      const dy = pts[i].y - y;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) { bestD2 = d2; best = i; }
    }
    const a = pts[best];
    const b = pts[(best + 1) % this.count];
    const segLen = this.dist[best + 1] - this.dist[best] || 1;
    // Project onto the segment for a finer s.
    const abx = b.x - a.x, aby = b.y - a.y;
    const t = Math.min(1, Math.max(0, ((x - a.x) * abx + (y - a.y) * aby) / (segLen * segLen)));
    const s = this.dist[best] + t * segLen;
    const cx = a.x + abx * t, cy = a.y + aby * t;
    const heading = Math.atan2(aby, abx);
    // Signed lateral offset: dot of (point - centre) with the left normal.
    const lat = -(x - cx) * Math.sin(heading) + (y - cy) * Math.cos(heading);
    return { s, lateral: lat, dist: Math.sqrt(bestD2), heading };
  }

  // Is (x, y) on asphalt / on gravel runoff / past the wall?
  surfaceAt(x, y) {
    const near = this.nearest(x, y);
    const a = Math.abs(near.lateral);
    if (a <= GAME.roadHalfWidth) return { kind: 'asphalt', near };
    if (a <= GAME.roadHalfWidth + GAME.runoff) return { kind: 'gravel', near };
    return { kind: 'wall', near };
  }

  // Curvature ahead of distance s, used by the AI to brake for corners:
  // mean absolute heading change per unit distance over the next `ahead` units.
  curvatureAhead(s, ahead = 420) {
    const p0 = this.pointAt(s);
    const p1 = this.pointAt(s + ahead * 0.5);
    const p2 = this.pointAt(s + ahead);
    let d1 = p1.angle - p0.angle;
    let d2 = p2.angle - p1.angle;
    while (d1 > Math.PI) d1 -= 2 * Math.PI;
    while (d1 < -Math.PI) d1 += 2 * Math.PI;
    while (d2 > Math.PI) d2 -= 2 * Math.PI;
    while (d2 < -Math.PI) d2 += 2 * Math.PI;
    return (Math.abs(d1) + Math.abs(d2)) / ahead;
  }
}
