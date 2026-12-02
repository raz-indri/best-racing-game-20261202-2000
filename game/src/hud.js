// HUD: the DOM readouts (lap, position, checkpoints, times, speed) and the
// corner minimap that shows the whole Cinder Loop with every car as a dot.

import { GAME } from './config.js';

export function formatTime(t) {
  if (t === null || t === undefined || !isFinite(t)) return '—';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

export class Hud {
  constructor() {
    this.el = {
      lap: document.getElementById('lap-now'),
      pos: document.getElementById('pos-now'),
      cp: document.getElementById('cp-line'),
      time: document.getElementById('time-now'),
      last: document.getElementById('time-last'),
      best: document.getElementById('time-best'),
      speed: document.getElementById('speed-now'),
      speedBar: document.getElementById('speed-bar'),
      msg: document.getElementById('hud-msg'),
      sub: document.getElementById('hud-sub'),
      toast: document.getElementById('hud-toast'),
      map: document.getElementById('hud-map'),
    };
    this.mapCtx = this.el.map.getContext('2d');
    this.toastTimer = null;
  }

  update(player, cars, raceTime) {
    this.el.lap.textContent = Math.min(player.lap, GAME.laps);
    this.el.pos.textContent = player.position;
    this.el.cp.textContent = `CHECKPOINT ${player.checkpoints}/${GAME.checkpoints}`;
    this.el.time.textContent = formatTime(raceTime);
    this.el.last.textContent = formatTime(player.lastLapTime);
    this.el.best.textContent = formatTime(player.bestLapTime);
    this.el.speed.textContent = player.speedKmh;
    this.el.speedBar.style.width = `${Math.min(100, (Math.abs(player.speed) / GAME.maxSpeed) * 100)}%`;
    this.drawMap(cars);
  }

  drawMap(cars) {
    const map = this.el.map;
    const ctx = this.mapCtx;
    const track = cars[0]?.track;
    if (!track) return;
    const b = track.bounds;
    const pad = 8;
    const scale = Math.min(
      (map.width - pad * 2) / (b.maxX - b.minX),
      (map.height - pad * 2) / (b.maxY - b.minY),
    );
    const ox = pad - b.minX * scale + ((map.width - pad * 2) - (b.maxX - b.minX) * scale) / 2;
    const oy = pad - b.minY * scale + ((map.height - pad * 2) - (b.maxY - b.minY) * scale) / 2;
    ctx.clearRect(0, 0, map.width, map.height);
    ctx.strokeStyle = '#f5f0dc';
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    track.points.forEach((p, i) => {
      const x = p.x * scale + ox, y = p.y * scale + oy;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.stroke();
    for (const car of cars) {
      ctx.fillStyle = car.driver.player ? '#ffd23e' : car.driver.color;
      ctx.beginPath();
      ctx.arc(car.x * scale + ox, car.y * scale + oy, car.driver.player ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
      if (car.driver.player) {
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
  }

  showMessage(text, sub = '') {
    this.el.msg.textContent = text;
    this.el.msg.style.display = 'block';
    this.el.sub.textContent = sub;
    this.el.sub.style.display = sub ? 'block' : 'none';
  }

  hideMessage() {
    this.el.msg.style.display = 'none';
    this.el.sub.style.display = 'none';
  }

  toast(text, ms = 2200) {
    this.el.toast.textContent = text;
    this.el.toast.style.display = 'block';
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.el.toast.style.display = 'none';
    }, ms);
  }
}
