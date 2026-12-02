// Canvas renderer: draws the world (grass, gravel, asphalt, kerbs, start line,
// scenery), the cars with skid marks and particles, and the speed feel
// (camera zoom with speed, dust, sparks, speed lines).

import { COLORS, GAME, TRACK_NAME } from './config.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.W = canvas.width;
    this.H = canvas.height;
    this.camX = 0;
    this.camY = 0;
    this.zoom = 0.62;
    this.zoomTarget = 0.62;
    this.skids = [];      // {x1,y1,x2,y2,life}
    this.particles = [];  // {x,y,vx,vy,life,maxLife,kind}
    this.trees = [];
  }

  seedScenery(track) {
    // Deterministic scenery: acacia-like trees and rocks scattered off-track.
    let seed = 1234567;
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    this.trees = [];
    for (let i = 0; i < 90; i++) {
      const s = rnd() * track.length;
      const side = rnd() < 0.5 ? -1 : 1;
      const off = (GAME.roadHalfWidth + GAME.runoff + 40 + rnd() * 260) * side;
      const p = track.pointAt(s);
      const nx = -Math.sin(p.angle), ny = Math.cos(p.angle);
      this.trees.push({
        x: p.x + nx * off, y: p.y + ny * off,
        r: 12 + rnd() * 16, rock: rnd() < 0.25, hue: rnd(),
      });
    }
  }

  addSkid(x1, y1, x2, y2) {
    this.skids.push({ x1, y1, x2, y2, life: 1 });
    if (this.skids.length > 900) this.skids.splice(0, this.skids.length - 900);
  }

  addDust(x, y, n = 1) {
    for (let i = 0; i < n; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 14, y: y + (Math.random() - 0.5) * 14,
        vx: (Math.random() - 0.5) * 40, vy: (Math.random() - 0.5) * 40,
        life: 0.7, maxLife: 0.7, kind: 'dust',
      });
    }
    if (this.particles.length > 500) this.particles.splice(0, this.particles.length - 500);
  }

  addSparks(x, y, n = 4) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 120 + Math.random() * 180;
      this.particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: 0.35, maxLife: 0.35, kind: 'spark',
      });
    }
  }

  addConfetti(x, y) {
    const cols = ['#ffd23e', '#ff5a3c', '#2fd4c4', '#9b6bff', '#59d867'];
    for (let i = 0; i < 90; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 60 + Math.random() * 260;
      this.particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120,
        life: 1.4, maxLife: 1.4, kind: 'confetti', color: cols[i % cols.length],
      });
    }
  }

  update(dt, focusCar) {
    // Camera eases toward the player and zooms out slightly with speed.
    const lookX = focusCar.x + Math.cos(focusCar.angle) * 90;
    const lookY = focusCar.y + Math.sin(focusCar.angle) * 90;
    this.camX += (lookX - this.camX) * Math.min(1, dt * 4);
    this.camY += (lookY - this.camY) * Math.min(1, dt * 4);
    const speedRatio = Math.abs(focusCar.speed) / GAME.maxSpeed;
    this.zoomTarget = 0.62 - speedRatio * 0.12;
    this.zoom += (this.zoomTarget - this.zoom) * Math.min(1, dt * 2);
    for (const s of this.skids) s.life -= dt * 0.12;
    this.skids = this.skids.filter((s) => s.life > 0);
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.96;
      p.vy *= 0.96;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }

  draw(track, cars, raceState) {
    const ctx = this.ctx;
    const z = this.zoom;
    ctx.save();
    // Sunset gradient sky backdrop.
    const sky = ctx.createLinearGradient(0, 0, 0, this.H);
    sky.addColorStop(0, '#3a1f14');
    sky.addColorStop(0.55, '#241812');
    sky.addColorStop(1, '#191009');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, this.W, this.H);

    ctx.translate(this.W / 2, this.H / 2);
    ctx.scale(z, z);
    ctx.translate(-this.camX, -this.camY);

    this.drawGround(ctx, track);
    this.drawSkids(ctx);
    this.drawTrack(ctx, track);
    this.drawStartLine(ctx, track);
    this.drawScenery(ctx);
    // Cars furthest first so the leader overlaps cleanly.
    const sorted = [...cars].sort((a, b) => (a.y - b.y));
    for (const car of sorted) this.drawCar(ctx, car);
    this.drawParticles(ctx);
    ctx.restore();

    this.drawSpeedLines(ctx, raceState);
    this.drawVignette(ctx);
    this.drawTrackLabel(ctx);
  }

  drawGround(ctx, track) {
    // Big grass field with a subtle checker of two greens. The pad is wide
    // enough that the follow camera never sees past the grass at any zoom.
    const b = track.bounds;
    const pad = 1500;
    ctx.fillStyle = COLORS.grassA;
    ctx.fillRect(b.minX - pad, b.minY - pad, b.maxX - b.minX + pad * 2, b.maxY - b.minY + pad * 2);
    ctx.fillStyle = COLORS.grassB;
    const cell = 260;
    for (let x = Math.floor((b.minX - pad) / cell) * cell; x < b.maxX + pad; x += cell) {
      for (let y = Math.floor((b.minY - pad) / cell) * cell; y < b.maxY + pad; y += cell) {
        if (((x + y) / cell) % 2 === 0) ctx.fillRect(x, y, cell, cell);
      }
    }
    // Gravel runoff ring around the road.
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = COLORS.gravel;
    ctx.lineWidth = (GAME.roadHalfWidth + GAME.runoff) * 2;
    ctx.beginPath();
    track.points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    ctx.stroke();
  }

  drawTrack(ctx, track) {
    // Asphalt ribbon.
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = COLORS.asphalt;
    ctx.lineWidth = GAME.roadHalfWidth * 2;
    ctx.beginPath();
    track.points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    ctx.stroke();
    // Centre dashes.
    ctx.strokeStyle = COLORS.line;
    ctx.lineWidth = 4;
    ctx.setLineDash([34, 44]);
    ctx.beginPath();
    track.points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    ctx.stroke();
    ctx.setLineDash([]);
    // Red/white kerbs on both edges.
    for (const side of [-1, 1]) {
      for (let i = 0; i < track.count; i += 4) {
        const p = track.points[i];
        const q = track.points[(i + 2) % track.count];
        const ang = Math.atan2(q.y - p.y, q.x - p.x);
        const nx = -Math.sin(ang), ny = Math.cos(ang);
        const off = GAME.roadHalfWidth * side;
        const cx = p.x + nx * off, cy = p.y + ny * off;
        ctx.fillStyle = (Math.floor(i / 4) % 2 === 0) ? COLORS.kerbRed : COLORS.kerbWhite;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(ang);
        ctx.fillRect(-14, -7, 28, 14);
        ctx.restore();
      }
    }
  }

  drawStartLine(ctx, track) {
    const p = track.pointAt(0);
    const nx = -Math.sin(p.angle), ny = Math.cos(p.angle);
    const half = GAME.roadHalfWidth;
    const rows = 2, cols = 8;
    const cellW = (half * 2) / cols;
    const cellH = 12;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const lx = -half + c * cellW;
        const ly = -cellH + r * cellH;
        ctx.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#ffffff';
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.fillRect(lx, ly, cellW, cellH);
        ctx.restore();
      }
    }
    // "START" painted on the asphalt just past the line.
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('START', 0, 64);
    ctx.restore();
  }

  drawScenery(ctx) {
    for (const t of this.trees) {
      if (t.rock) {
        ctx.fillStyle = '#8d8578';
        ctx.beginPath();
        ctx.arc(t.x, t.y, t.r * 0.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#a89d8a';
        ctx.beginPath();
        ctx.arc(t.x - t.r * 0.25, t.y - t.r * 0.25, t.r * 0.4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.beginPath();
        ctx.ellipse(t.x + 6, t.y + 8, t.r, t.r * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = t.hue < 0.5 ? '#2f6b2a' : '#3a7d33';
        ctx.beginPath();
        ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = t.hue < 0.5 ? '#4c9a3f' : '#57a848';
        ctx.beginPath();
        ctx.arc(t.x - t.r * 0.3, t.y - t.r * 0.3, t.r * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  drawSkids(ctx) {
    ctx.lineCap = 'round';
    for (const s of this.skids) {
      ctx.strokeStyle = `rgba(20, 12, 8, ${0.55 * s.life})`;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
    }
  }

  drawCar(ctx, car) {
    const d = car.driver;
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(2, 4, 20, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    // Body: nose, cockpit, spoiler — silhouette differs per driver number plate.
    ctx.fillStyle = d.dark;
    ctx.fillRect(-19, -11, 38, 22); // base
    ctx.fillStyle = d.color;
    ctx.beginPath();
    ctx.moveTo(-17, -9);
    ctx.lineTo(10, -9);
    ctx.lineTo(19, -5);
    ctx.lineTo(19, 5);
    ctx.lineTo(10, 9);
    ctx.lineTo(-17, 9);
    ctx.closePath();
    ctx.fill();
    // Windshield + roof.
    ctx.fillStyle = '#18242e';
    ctx.beginPath();
    ctx.moveTo(-2, -7);
    ctx.lineTo(8, -7);
    ctx.lineTo(10, 7);
    ctx.lineTo(-2, 7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(4, -6, 3, 12);
    // Spoiler.
    ctx.fillStyle = d.dark;
    ctx.fillRect(-21, -11, 4, 22);
    // Wheels.
    ctx.fillStyle = '#101010';
    ctx.fillRect(-13, -12, 9, 4);
    ctx.fillRect(-13, 8, 9, 4);
    ctx.fillRect(8, -12, 9, 4);
    ctx.fillRect(8, 8, 9, 4);
    // Number plate on the roof.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(d.number), -6, 0);
    // Player marker: gold chevron above the car.
    if (d.player) {
      ctx.rotate(-car.angle);
      ctx.fillStyle = '#ffd23e';
      ctx.beginPath();
      ctx.moveTo(0, -26);
      ctx.lineTo(-7, -36);
      ctx.lineTo(7, -36);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    // Off-track dust and wall sparks are emitted by the game loop.
  }

  drawParticles(ctx) {
    for (const p of this.particles) {
      const a = Math.max(0, p.life / p.maxLife);
      if (p.kind === 'dust') {
        ctx.fillStyle = `rgba(214, 186, 140, ${0.5 * a})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 9 + (1 - a) * 14, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'spark') {
        ctx.fillStyle = COLORS.spark;
        ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
      } else if (p.kind === 'confetti') {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = a;
        ctx.fillRect(p.x - 3, p.y - 2, 6, 4);
        ctx.globalAlpha = 1;
      }
    }
  }

  drawSpeedLines(ctx, raceState) {
    const ratio = raceState.speedRatio || 0;
    if (ratio < 0.55) return;
    const n = Math.floor((ratio - 0.5) * 26);
    ctx.save();
    ctx.strokeStyle = `rgba(255,255,255,${0.10 + ratio * 0.12})`;
    ctx.lineWidth = 2;
    for (let i = 0; i < n; i++) {
      const edge = i % 4;
      let x, y, len = 40 + Math.random() * 80;
      if (edge === 0) { x = Math.random() * this.W; y = -10; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + len); ctx.stroke(); }
      else if (edge === 1) { x = Math.random() * this.W; y = this.H + 10; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - len); ctx.stroke(); }
      else if (edge === 2) { x = -10; y = Math.random() * this.H; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len, y); ctx.stroke(); }
      else { x = this.W + 10; y = Math.random() * this.H; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - len, y); ctx.stroke(); }
    }
    ctx.restore();
  }

  drawVignette(ctx) {
    const g = ctx.createRadialGradient(
      this.W / 2, this.H / 2, this.H * 0.45,
      this.W / 2, this.H / 2, this.H * 0.95,
    );
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.38)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, this.W, this.H);
  }

  drawTrackLabel(ctx) {
    ctx.save();
    ctx.font = 'bold 13px Verdana, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.textAlign = 'center';
    ctx.fillText(`${TRACK_NAME.toUpperCase()} · 3 LAPS · 6 CARS`, this.W / 2, this.H - 16);
    ctx.restore();
  }
}
