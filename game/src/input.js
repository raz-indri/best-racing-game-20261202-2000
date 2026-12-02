// Keyboard + mouse input. Keys are tracked as a held set; the game reads a
// normalised { throttle, brake, steer, handbrake } object each frame.

export class Input {
  constructor() {
    this.keys = new Set();
    this.onPause = null;
    this.onRestart = null;
    this.onMute = null;
    this.onCamera = null;
    this.onAnyKey = null;
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.key.toLowerCase());
      if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') this.onPause?.();
      if (e.key === 'r' || e.key === 'R') this.onRestart?.();
      if (e.key === 'm' || e.key === 'M') this.onMute?.();
      if (e.key === 'c' || e.key === 'C') this.onCamera?.();
      if (e.key === 'Enter') this.onAnyKey?.();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());
  }

  get drive() {
    const k = this.keys;
    const up = k.has('w') || k.has('arrowup');
    const down = k.has('s') || k.has('arrowdown');
    const left = k.has('a') || k.has('arrowleft');
    const right = k.has('d') || k.has('arrowright');
    return {
      throttle: up ? 1 : 0,
      brake: down ? 1 : 0,
      steer: (left ? -1 : 0) + (right ? 1 : 0),
      handbrake: k.has(' '),
    };
  }

  get anyKey() {
    return this.keys.size > 0;
  }
}
