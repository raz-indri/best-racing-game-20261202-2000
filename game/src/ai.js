// AI rivals: each follows the racing line (the spline, with its own lateral
// offset), brakes for corners by reading curvature ahead, and rubber-bands
// gently so the field stays close for the whole race.

import { GAME } from './config.js';

export class AiDriver {
  constructor(car, track, player) {
    this.car = car;
    this.track = track;
    this.player = player;
    // Each rival picks a favourite line across the road and a small speed wobble.
    this.lane = (Math.random() * 2 - 1) * (GAME.roadHalfWidth - 26);
    this.wobblePhase = Math.random() * Math.PI * 2;
    this.wobbleSpeed = 0.25 + Math.random() * 0.2;
    this.skill = car.driver.skill;
  }

  // Returns the same input shape Car.update expects.
  input(dt, raceTime) {
    const car = this.car;
    const track = this.track;
    const near = track.nearest(car.x, car.y);

    // Target: a point ahead on the spline, on our lane, with a little weave.
    const lookAhead = 150 + Math.abs(car.speed) * 0.45;
    const weave = Math.sin(raceTime * this.wobbleSpeed + this.wobblePhase) * 14;
    const target = track.pointAt(near.s + lookAhead);
    const nx = -Math.sin(target.angle), ny = Math.cos(target.angle);
    const tx = target.x + nx * (this.lane + weave);
    const ty = target.y + ny * (this.lane + weave);

    // Steer toward the target.
    const desired = Math.atan2(ty - car.y, tx - car.x);
    let diff = desired - car.angle;
    while (diff > Math.PI) diff -= 2 * Math.PI;
    while (diff < -Math.PI) diff += 2 * Math.PI;
    const steer = Math.max(-1, Math.min(1, diff * 2.4));

    // Target speed: slower where the road bends ahead, faster on straights.
    const curve = track.curvatureAhead(near.s, 460);
    let targetSpeed = GAME.maxSpeed * this.skill * (1 - Math.min(0.55, curve * 260));
    targetSpeed = Math.max(210, targetSpeed);

    // Rubber band: a rival far behind the player gains a little pace,
    // one far ahead eases off, so the field stays close.
    if (this.player && !this.player.finished) {
      const gap = (this.player.lap - car.lap) * track.length +
        (this.player.distance - car.distance);
      if (gap > 500) targetSpeed *= 1.07;
      else if (gap < -500) targetSpeed *= 0.94;
    }
    // After the player finishes, rivals cruise home at their own pace.
    if (car.finished) targetSpeed = 0;

    const throttle = car.speed < targetSpeed ? 1 : 0;
    const brake = car.speed > targetSpeed + 60 ? 0.85 : 0;
    return { throttle, brake, steer, handbrake: false };
  }
}
