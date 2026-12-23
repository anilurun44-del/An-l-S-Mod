// Tiny synthesized sound effects (no asset files needed).
export class Sfx {
  constructor() {
    this.ctx = null; this.enabled = true; this.flameOn = false; this.flameNodes = null;
  }

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.enabled ? 0.55 : 0;
      this.master.connect(this.ctx.destination);
      const len = Math.floor(this.ctx.sampleRate * 1.2);
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    } catch (e) { this.ctx = null; }
  }

  toggle() {
    this.enabled = !this.enabled;
    if (this.master) this.master.gain.value = this.enabled ? 0.55 : 0;
    if (!this.enabled) this.setFlame(false);
    return this.enabled;
  }

  _noise(dur, filterType, f0, f1, gain, q = 0.8) {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
    const flt = this.ctx.createBiquadFilter(); flt.type = filterType; flt.Q.value = q;
    flt.frequency.setValueAtTime(f0, t); flt.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(flt); flt.connect(g); g.connect(this.master);
    src.start(t); src.stop(t + dur + 0.05);
  }

  _tone(type, f0, f1, dur, gain) {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator(); osc.type = type;
    osc.frequency.setValueAtTime(f0, t); osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(this.master);
    osc.start(t); osc.stop(t + dur + 0.05);
  }

  setFlame(on) {
    if (!this.ctx) return;
    if (on) {
      if (this.flameOn || !this.enabled) return;
      this.flameOn = true;
      const t = this.ctx.currentTime;
      const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
      const flt = this.ctx.createBiquadFilter(); flt.type = 'bandpass'; flt.frequency.value = 420; flt.Q.value = 0.6;
      const g = this.ctx.createGain(); g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(0.22, t + 0.08);
      src.connect(flt); flt.connect(g); g.connect(this.master);
      src.start(t);
      this.flameNodes = { src, g };
    } else if (this.flameOn) {
      this.flameOn = false;
      const { src, g } = this.flameNodes || {};
      if (g && this.ctx) {
        const t = this.ctx.currentTime;
        g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t);
        g.gain.linearRampToValueAtTime(0.0001, t + 0.12);
        try { src.stop(t + 0.2); } catch (e) {}
      }
      this.flameNodes = null;
    }
  }

  shot() { this._noise(0.32, 'bandpass', 1600, 220, 0.9, 0.6); this._tone('sine', 130, 45, 0.25, 0.55); }
  flare() { this._noise(0.2, 'highpass', 900, 2400, 0.4); this._tone('triangle', 520, 180, 0.16, 0.25); }
  swing() { this._noise(0.18, 'bandpass', 700, 1800, 0.3, 1.5); }
  hit() { this._tone('square', 170, 70, 0.14, 0.32); this._noise(0.12, 'lowpass', 700, 150, 0.5); }
  explosion() {
    this._noise(1.0, 'lowpass', 1400, 70, 1.0, 0.5);
    this._tone('sine', 95, 26, 0.9, 0.9);
    this._noise(0.25, 'highpass', 1800, 600, 0.35);
  }
  grab() { this._tone('sine', 280, 760, 0.14, 0.22); }
  throw() { this._tone('sawtooth', 620, 180, 0.18, 0.18); this._noise(0.15, 'bandpass', 900, 300, 0.25); }
  spawn() { this._tone('triangle', 340, 680, 0.12, 0.25); }
  click() { this._tone('square', 480, 320, 0.06, 0.1); }
  jump() { this._tone('sine', 240, 420, 0.1, 0.1); }
}
