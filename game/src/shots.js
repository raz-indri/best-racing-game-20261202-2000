// Screenshot staging: ?shot=start|race|drift|finish puts the game into a
// deterministic, photogenic state so the maker's screenshots are real renders
// of the game's own code, taken in a browser. In staged states the player
// car drives itself (autopilot) so the shot keeps racing with no keyboard.

import { GAME } from './config.js';
import { AiDriver } from './ai.js';

function placeCar(game, car, s, lateral, speed) {
  const L = game.track.length;
  const p = game.track.pointAt(s);
  const nx = -Math.sin(p.angle), ny = Math.cos(p.angle);
  car.x = p.x + nx * lateral;
  car.y = p.y + ny * lateral;
  car.angle = p.angle;
  car.speed = speed;
  car.prevS = ((s % L) + L) % L;
  // Distance travelled this lap, so positions rank correctly.
  car.distance = ((s % L) + L) % L;
}

function stageField(game, layout, lap, raceTime, lapStart, lastLap) {
  // layout: per-car { sOffset, lateral, speed } in game.cars order.
  game.cars.forEach((car, i) => {
    car.lap = lap;
    car.lapStartTime = lapStart;
    car.lastLapTime = lastLap;
    car.bestLapTime = lastLap;
    car.checkpoints = lap === 1 ? 0 : Math.min(GAME.checkpoints, Math.floor((((layout[i].s % game.track.length) + game.track.length) % game.track.length) / game.track.length * 4));
    placeCar(game, car, layout[i].s, layout[i].lateral, layout[i].speed);
  });
  game.raceTime = raceTime;
  // The player drives itself in staged shots.
  game.playerAi = new AiDriver(game.player, game.track, null);
}

export function stageShot(game, shot) {
  const track = game.track;
  const L = track.length;
  const cars = game.cars;
  game.state = 'racing';
  game.raceTime = 0;
  game.countdown = 0;
  document.getElementById('menu').classList.add('hidden');
  document.getElementById('results').classList.add('hidden');

  if (shot === 'start') {
    // The full grid on the start line, countdown about to fire.
    cars.forEach((car) => car.resetToGrid());
    game.state = 'countdown';
    game.countdown = 3.0;
    game.raceTime = 0;
    game.hud.showMessage('3', 'LIGHTS OUT IN 3… 2… 1…');
    game.renderer.camX = cars[0].x;
    game.renderer.camY = cars[0].y;
    return;
  }

  if (shot === 'race') {
    // Lap 2, the pack bunched through the sweeping bowl, player 3rd.
    // game.cars order: VOLT, MIRA, JUNO, KAI, NOVA, RAZ (player last).
    const base = L * 0.52;
    stageField(game, [
      { s: base + 46, lateral: -20, speed: 440 },
      { s: base + 18, lateral: 22, speed: 436 },
      { s: base - 48, lateral: 20, speed: 428 },
      { s: base - 82, lateral: -28, speed: 424 },
      { s: base - 116, lateral: 24, speed: 420 },
      { s: base - 14, lateral: -24, speed: 432 },
    ], 2, 96.4, 58.1, 38.3);
    game.hud.hideMessage();
    game.hud.toast('LAP 2/3 — BATTLE FOR 3RD', 999999);
    return;
  }

  if (shot === 'drift') {
    // Player 2nd, drifting the hairpin with a skid trail behind it.
    const base = L * 0.30;
    stageField(game, [
      { s: base + 30, lateral: -14, speed: 400 },
      { s: base - 52, lateral: 16, speed: 386 },
      { s: base - 96, lateral: -22, speed: 380 },
      { s: base - 140, lateral: 24, speed: 374 },
      { s: base - 184, lateral: -26, speed: 368 },
      { s: base - 8, lateral: 20, speed: 392 },
    ], 2, 61.2, 33.4, 27.8);
    const p = game.player;
    p.angle += 0.38;
    p.drifting = true;
    p.skid = 1;
    // A clean drift trail along the racing line behind the player.
    for (let i = 0; i < 22; i++) {
      const a = track.pointAt(base - 8 - i * 9);
      const b = track.pointAt(base - 8 - (i + 1) * 9);
      game.renderer.addSkid(a.x + 10, a.y + 6, b.x + 10, b.y + 6);
      game.renderer.addSkid(a.x - 10, a.y - 6, b.x - 10, b.y - 6);
    }
    game.renderer.addDust(p.x - 30, p.y + 10, 6);
    game.hud.hideMessage();
    return;
  }

  if (shot === 'finish') {
    // Final lap, player first across the line, confetti in the air.
    const base = L * 0.998;
    stageField(game, [
      { s: base - 40, lateral: -18, speed: 520 },
      { s: base - 74, lateral: 20, speed: 512 },
      { s: base - 108, lateral: 22, speed: 505 },
      { s: base - 142, lateral: -24, speed: 498 },
      { s: base - 176, lateral: 18, speed: 490 },
      { s: base - 8, lateral: -20, speed: 540 },
    ], 3, 154.8, 104.2, 50.6);
    game.renderer.addConfetti(game.player.x + 60, game.player.y - 40);
    game.hud.showMessage('FINISH!', 'LAP 3/3 · CINDER LOOP');
    return;
  }
}

export function shotFromUrl() {
  const q = new URLSearchParams(window.location.search);
  return q.get('shot');
}
