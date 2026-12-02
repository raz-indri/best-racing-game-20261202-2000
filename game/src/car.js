// Car physics: one arcade car, shared by the player and the AI rivals.
// Position is free 2D; the track is consulted for surface (asphalt / gravel /
// wall) and for lap progress. Steering, drift and wall scrapes live here.

import { GAME } from './config.js';

export class Car {
  constructor(driver, track, gridSlot) {
    this.driver = driver;
    this.track = track;
    this.gridSlot = gridSlot;
    this.resetToGrid();
    this.speed = 0;          // signed forward speed, world units / s
    this.steer = 0;          // smoothed steering input, -1..1
    this.drifting = false;
    this.offroad = false;
    this.scraping = false;
    this.distance = 0;       // total arc distance travelled this race
    this.lap = 1;
    this.checkpoints = 0;    // checkpoints passed this lap (0..3)
    this.lapStartTime = 0;
    this.lastLapTime = null;
    this.bestLapTime = null;
    this.finished = false;
    this.finishTime = null;
    this.position = gridSlot + 1;
    this.skid = 0;           // skid intensity 0..1 for sound + marks
  }

  resetToGrid() {
    // Grid slots: two columns behind the start line, player at the back.
    const row = Math.floor(this.gridSlot / 2);
    const col = this.gridSlot % 2;
    const s = -30 - row * 46;
    const side = col === 0 ? -26 : 26;
    const p = this.track.pointAt(s);
    const nx = -Math.sin(p.angle), ny = Math.cos(p.angle);
    this.x = p.x + nx * side;
    this.y = p.y + ny * side;
    this.angle = p.angle;
    this.s = this.track.length + s; // just behind the line, wraps to lap 1
    this.prevS = this.s;
  }

  // One physics step. Input: { throttle 0..1, brake 0..1, steer -1..1, handbrake bool }.
  update(dt, input, raceTime) {
    if (this.finished) {
      // Coast to a stop after the line.
      this.speed = Math.max(0, this.speed - GAME.brake * 0.5 * dt);
    } else {
      const surf = this.track.surfaceAt(this.x, this.y);
      this.offroad = surf.kind !== 'asphalt';
      const topSpeed = surf.kind === 'asphalt' ? GAME.maxSpeed : GAME.maxSpeedOffroad;
      const drag = surf.kind === 'asphalt' ? GAME.drag : GAME.offroadDrag;

      // Throttle / brake / reverse.
      if (input.throttle > 0) this.speed += GAME.accel * input.throttle * dt;
      if (input.brake > 0) {
        if (this.speed > 12) this.speed -= GAME.brake * input.brake * dt;
        else this.speed -= GAME.accel * 0.45 * input.brake * dt; // reverse
      }
      if (input.handbrake) this.speed -= this.speed * 2.2 * dt;
      this.speed -= this.speed * drag * dt * 0.35;
      if (this.speed > topSpeed) this.speed = Math.max(topSpeed, this.speed - GAME.brake * dt);
      if (this.speed < -GAME.reverseMax) this.speed = -GAME.reverseMax;

      // Steering: less bite at very low speed, drift slide at high speed + lock.
      const speedFactor = Math.min(1, Math.abs(this.speed) / 260);
      const targetSteer = input.steer;
      this.steer += (targetSteer - this.steer) * Math.min(1, dt * 10);
      const steerAuthority = GAME.steerRate * speedFactor * (this.speed < 0 ? -1 : 1);
      this.angle += this.steer * steerAuthority * dt;
      this.drifting = Math.abs(this.steer) > 0.72 && Math.abs(this.speed) > 330 && !input.handbrake;
      if (this.drifting) {
        // Drift: heading turns faster than velocity, rear steps out.
        this.angle += this.steer * 0.55 * dt;
        this.speed -= this.speed * 0.12 * dt;
      }
      this.skid = this.drifting ? 1 : Math.max(0, this.skid - dt * 4);

      // Move.
      const nx = this.x + Math.cos(this.angle) * this.speed * dt;
      const ny = this.y + Math.sin(this.angle) * this.speed * dt;
      this.x = nx;
      this.y = ny;

      // Wall: past the gravel, push back onto the runoff and slide along it.
      // The car is turned toward the road direction so it never wedges
      // nose-first into the barrier and gets stuck.
      const after = this.track.surfaceAt(this.x, this.y);
      this.scraping = false;
      if (after.kind === 'wall') {
        const near = after.near;
        const maxLat = GAME.roadHalfWidth + GAME.runoff;
        const clamped = Math.max(-maxLat, Math.min(maxLat, near.lateral));
        const p = this.track.pointAt(near.s);
        const nx2 = -Math.sin(p.angle), ny2 = Math.cos(p.angle);
        this.x = p.x + nx2 * clamped;
        this.y = p.y + ny2 * clamped;
        let diff = p.angle - this.angle;
        while (diff > Math.PI) diff -= 2 * Math.PI;
        while (diff < -Math.PI) diff += 2 * Math.PI;
        if (Math.abs(diff) < 1.4) this.angle += diff * Math.min(1, dt * 3);
        this.speed *= Math.max(0.55, 1 - 0.5 * dt);
        this.scraping = true;
      }
    }

    // Lap progress from the nearest track point, robust to wrap-around.
    const near = this.track.nearest(this.x, this.y);
    this.sProgress = near.s;
    let ds = near.s - (this.prevS % this.track.length);
    if (ds > this.track.length / 2) ds -= this.track.length;
    if (ds < -this.track.length / 2) ds += this.track.length;
    if (ds > 0 && ds < 120) this.distance += ds;
    this.prevS = near.s;

    // Checkpoints then the line.
    if (!this.finished) {
      const lapS = near.s;
      const nextCp = this.track.checkpointDistances[this.checkpoints];
      if (nextCp !== undefined && lapS >= nextCp && this.checkpoints < GAME.checkpoints) {
        // Only counts if we passed it in order (no skipping backwards).
        if (lapS - nextCp < 400) this.checkpoints++;
      }
      const crossed = this.prevS !== undefined && near.s < 240 && this.distance > this.track.length * 0.5;
      if (crossed && this.checkpoints >= GAME.checkpoints) this.completeLap(raceTime);
    }
  }

  completeLap(raceTime) {
    const lapTime = raceTime - this.lapStartTime;
    this.lastLapTime = lapTime;
    if (this.bestLapTime === null || lapTime < this.bestLapTime) this.bestLapTime = lapTime;
    this.checkpoints = 0;
    this.distance = 0;
    if (this.lap >= GAME.laps) {
      this.finished = true;
      this.finishTime = raceTime;
    } else {
      this.lap++;
    }
    this.lapStartTime = raceTime;
  }

  get speedKmh() {
    return Math.round(Math.abs(this.speed) * 0.36);
  }
}
