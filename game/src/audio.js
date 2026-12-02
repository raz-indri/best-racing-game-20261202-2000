// Synthesised sound: no audio files. A WebAudio engine hum whose pitch follows
// speed, plus beeps for the countdown / checkpoints and noise for skids.
// Everything starts only after a user gesture (the Start button).

export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.skidSrc = null;
    this.skidGain = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    this.ctx = new Ctx();
    // Engine: two detuned sawtooths through a low-pass filter.
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 70;
    const osc2 = this.ctx.createOscillator();
    osc2.type = 'square';
    osc2.frequency.value = 35;
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 420;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(this.engineFilter);
    osc2.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.ctx.destination);
    this.engineOsc.start();
    osc2.start();
    this.engineOsc2 = osc2;
    // Skid: looped filtered noise.
    const len = this.ctx.sampleRate * 1;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.skidSrc = this.ctx.createBufferSource();
    this.skidSrc.buffer = buf;
    this.skidSrc.loop = true;
    const band = this.ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 900;
    this.skidGain = this.ctx.createGain();
    this.skidGain.gain.value = 0;
    this.skidSrc.connect(band);
    band.connect(this.skidGain);
    this.skidGain.connect(this.ctx.destination);
    this.skidSrc.start();
  }

  setEngine(speedRatio, racing) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const freq = 62 + speedRatio * 190;
    this.engineOsc.frequency.setTargetAtTime(freq, t, 0.06);
    this.engineOsc2.frequency.setTargetAtTime(freq * 0.5 + 3, t, 0.06);
    this.engineFilter.frequency.setTargetAtTime(380 + speedRatio * 900, t, 0.08);
    this.engineGain.gain.setTargetAtTime(racing ? 0.05 + speedRatio * 0.05 : 0.02, t, 0.1);
  }

  setSkid(amount) {
    if (!this.ctx || this.muted) return;
    this.skidGain.gain.setTargetAtTime(amount * 0.11, this.ctx.currentTime, 0.05);
  }

  beep(freq = 660, dur = 0.14, vol = 0.16) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.value = freq;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g);
    g.connect(this.ctx.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  countdown(final) {
    this.beep(final ? 990 : 440, final ? 0.4 : 0.16, 0.2);
  }

  checkpoint() {
    this.beep(880, 0.1, 0.12);
    setTimeout(() => this.beep(1320, 0.14, 0.12), 90);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.ctx) {
      this.engineGain.gain.value = 0;
      this.skidGain.gain.value = 0;
    }
    return this.muted;
  }
}
