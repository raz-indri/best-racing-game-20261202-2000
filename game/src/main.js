// Ember Ridge Grand Prix — game orchestration: the state machine (menu,
// countdown, racing, paused, results), the frame loop, positions, effects
// and the wiring between input, physics, sound, HUD and renderer.

import { GAME, DRIVERS, TRACK_NAME } from './config.js';
import { Track } from './track.js';
import { Car } from './car.js';
import { AiDriver } from './ai.js';
import { Renderer } from './render.js';
import { Hud, formatTime } from './hud.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { stageShot, shotFromUrl } from './shots.js';

const canvas = document.getElementById('game');
const track = new Track();
const renderer = new Renderer(canvas);
renderer.seedScenery(track);
const hud = new Hud();
const input = new Input();
const sound = new Sound();

const game = {
  track,
  cars: [],
  player: null,
  ais: [],
  renderer,
  hud,
  state: 'menu', // menu | countdown | racing | paused | finished
  raceTime: 0,
  countdown: 0,
  lastCount: 4,
  prevPaused: null,
};

function buildField() {
  game.cars = [];
  game.ais = [];
  // Grid order: rivals ahead, player last — the chase starts at the back.
  const order = [...DRIVERS].sort((a, b) => (a.player ? 1 : 0) - (b.player ? 1 : 0));
  order.forEach((driver, slot) => {
    const car = new Car(driver, track, slot);
    car.track = track;
    game.cars.push(car);
    if (driver.player) game.player = car;
    else game.ais.push(new AiDriver(car, track, game.player));
  });
  // Fix AI player refs now that the player object exists.
  for (const ai of game.ais) ai.player = game.player;
  renderer.camX = game.player.x;
  renderer.camY = game.player.y;
}

function startRace() {
  buildField();
  for (const car of game.cars) {
    car.lapStartTime = 0;
    car.speed = 0;
  }
  game.raceTime = 0;
  game.state = 'countdown';
  game.countdown = 3.6;
  game.lastCount = 4;
  document.getElementById('menu').classList.add('hidden');
  document.getElementById('results').classList.add('hidden');
  document.getElementById('paused').classList.add('hidden');
  sound.ensure();
}

function computePositions() {
  const L = track.length;
  const ranked = [...game.cars].sort((a, b) => {
    if (a.finished && b.finished) return (a.finishTime ?? 0) - (b.finishTime ?? 0);
    if (a.finished) return -1;
    if (b.finished) return 1;
    // Progress = laps completed plus distance travelled this lap. (Using the
    // nearest track point instead would rank a car just before the line
    // ahead of one just past it, because the point wraps to zero.)
    const pa = (a.lap - 1) * L + a.distance;
    const pb = (b.lap - 1) * L + b.distance;
    return pb - pa;
  });
  ranked.forEach((car, i) => { car.position = i + 1; });
  return ranked;
}

function showResults() {
  game.state = 'finished';
  const ranked = computePositions();
  const table = document.getElementById('res-table');
  table.innerHTML = '';
  ranked.forEach((car) => {
    const tr = document.createElement('tr');
    const pos = document.createElement('td');
    pos.textContent = `P${car.position}`;
    pos.style.fontWeight = '800';
    pos.style.color = car.driver.player ? '#ffd23e' : '#fff';
    const name = document.createElement('td');
    name.textContent = `${car.driver.name}  #${car.driver.number}`;
    const time = document.createElement('td');
    time.textContent = car.finished ? formatTime(car.finishTime) : 'DNF';
    tr.append(pos, name, time);
    table.appendChild(tr);
  });
  const p = game.player;
  document.getElementById('res-title').textContent =
    p.position === 1 ? 'YOU WIN THE RIDGE!' : `P${p.position} — RACE COMPLETE`;
  document.getElementById('res-sub').textContent =
    `${TRACK_NAME.toUpperCase()} · 3 LAPS · ${p.position === 1 ? 'CHAMPION' : `BEST LAP ${formatTime(p.bestLapTime)}`}`;
  document.getElementById('res-best').textContent =
    `Your best lap: ${formatTime(p.bestLapTime)} · Total: ${formatTime(p.finishTime)}`;
  document.getElementById('results').classList.remove('hidden');
  hud.hideMessage();
  sound.setEngine(0, false);
  sound.setSkid(0);
}

function togglePause() {
  if (game.state === 'racing' || game.state === 'countdown') {
    game.prevPaused = game.state;
    game.state = 'paused';
    document.getElementById('paused').classList.remove('hidden');
    sound.setEngine(0, false);
    sound.setSkid(0);
  } else if (game.state === 'paused') {
    game.state = game.prevPaused || 'racing';
    document.getElementById('paused').classList.add('hidden');
  }
}

input.onPause = togglePause;
input.onRestart = () => {
  if (game.state !== 'menu') startRace();
};
input.onMute = () => {
  const muted = sound.toggleMute();
  hud.toast(muted ? 'SOUND OFF' : 'SOUND ON');
};
input.onCamera = () => {
  renderer.zoomTarget = renderer.zoomTarget > 0.55 ? 0.45 : 0.62;
  hud.toast(renderer.zoomTarget > 0.55 ? 'CAMERA: CLOSE' : 'CAMERA: WIDE');
};
input.onAnyKey = () => {
  if (game.state === 'menu') startRace();
};
document.getElementById('btn-start').addEventListener('click', () => {
  sound.ensure();
  startRace();
});
document.getElementById('btn-again').addEventListener('click', startRace);
document.getElementById('btn-resume').addEventListener('click', togglePause);

buildField();

// Screenshot staging (?shot=...) — real renders of the game for the dossier.
const shot = shotFromUrl();
if (shot) stageShot(game, shot);

// Debug handle for playtesting (?debug=1): lets a test drive laps and check
// the finish flow without playing three full laps by hand.
if (shot || new URLSearchParams(window.location.search).has('debug')) {
  window.__ember = game;
}

let last = performance.now();
let prevSkid = new Map();

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (game.state === 'countdown') {
    game.countdown -= dt;
    const n = Math.ceil(game.countdown);
    if (n !== game.lastCount && n >= 1 && n <= 3) {
      game.lastCount = n;
      hud.showMessage(String(n));
      sound.countdown(false);
    }
    if (game.countdown <= 0) {
      game.state = 'racing';
      game.raceTime = 0;
      hud.showMessage('GO!', '3 LAPS · CATCH THEM ALL');
      sound.countdown(true);
      setTimeout(() => { if (game.state === 'racing') hud.hideMessage(); }, 900);
    }
  }

  if (game.state === 'racing') {
    game.raceTime += dt;
    // In staged screenshot mode the player drives itself (autopilot), so the
    // shot keeps racing instead of the car rolling to a stop with no input.
    const pin = game.playerAi ? game.playerAi.input(dt, game.raceTime) : input.drive;
    const prevCp = game.player.checkpoints;
    const prevLap = game.player.lap;
    game.player.update(dt, pin, game.raceTime);
    if (game.player.checkpoints > prevCp) {
      hud.toast(`CHECKPOINT ${game.player.checkpoints}/${GAME.checkpoints}`);
      sound.checkpoint();
    }
    if (game.player.lap > prevLap && !game.player.finished) {
      hud.toast(`LAP ${game.player.lap}/${GAME.laps} — ${formatTime(game.player.lastLapTime)}`);
      sound.checkpoint();
    }
    // Rivals.
    for (const ai of game.ais) {
      ai.car.update(dt, ai.input(dt, game.raceTime), game.raceTime);
    }
    computePositions();
    // Effects: dust off-road, sparks on the wall, skid marks while drifting.
    for (const car of game.cars) {
      const prev = prevSkid.get(car) || { x: car.x, y: car.y };
      if (car.drifting) {
        const bx = car.x - Math.cos(car.angle) * 14;
        const by = car.y - Math.sin(car.angle) * 14;
        renderer.addSkid(prev.x, prev.y, bx, by);
        renderer.addDust(bx, by, 1);
      }
      if (car.offroad && Math.abs(car.speed) > 120) renderer.addDust(car.x, car.y, 2);
      if (car.scraping) renderer.addSparks(car.x, car.y, 3);
      prevSkid.set(car, { x: car.x, y: car.y });
    }
    // Sound follows the player.
    sound.setEngine(Math.abs(game.player.speed) / GAME.maxSpeed, true);
    sound.setSkid(game.player.skid);
    // Finish: the player crossing the line ends the race.
    if (game.player.finished) {
      renderer.addConfetti(game.player.x + 40, game.player.y - 30);
      hud.showMessage(game.player.position === 1 ? 'YOU WIN!' : `P${game.player.position} — FINISH!`);
      setTimeout(showResults, 1600);
      game.state = 'finishing';
    }
  }

  if (game.state === 'finishing') {
    // Let the cars roll on while the result card prepares.
    game.raceTime += dt;
    for (const ai of game.ais) ai.car.update(dt, ai.input(dt, game.raceTime), game.raceTime);
    game.player.update(dt, { throttle: 0, brake: 0.4, steer: 0, handbrake: false }, game.raceTime);
  }

  if (game.state === 'menu') {
    // Attract mode: the camera slowly orbits the start line behind the grid.
    const t = now / 1000;
    const p = track.pointAt(-60);
    renderer.camX = p.x + Math.cos(t * 0.08) * 260;
    renderer.camY = p.y + Math.sin(t * 0.08) * 260;
  }

  renderer.update(dt, game.player);
  renderer.draw(track, game.cars, {
    speedRatio: Math.abs(game.player.speed) / GAME.maxSpeed,
  });
  if (game.state !== 'menu') hud.update(game.player, game.cars, game.raceTime);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
