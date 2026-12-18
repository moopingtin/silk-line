'use strict';
// Tiny WebAudio sound effects — no audio files needed.

const Sfx = {
  ctx: null, master: null, muted: false,

  init() {
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.5;
        this.master.connect(this.ctx.destination);
      } catch (e) { this.ctx = null; return; }
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  },

  tone(freq, dur, type = 'square', vol = 0.1, slideTo = 0, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.02);
  },

  noise(dur, vol = 0.1, freq = 2000, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
    const g = this.ctx.createGain(); g.gain.value = vol;
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t);
  },

  thwip()   { this.noise(0.12, 0.3, 3500); this.tone(1400, 0.1, 'triangle', 0.05, 500); },
  release() { this.tone(500, 0.08, 'triangle', 0.04, 900); },
  shoot()   { this.noise(0.08, 0.22, 2600); this.tone(800, 0.08, 'square', 0.03, 400); },
  freeze()  { this.tone(1200, 0.2, 'sine', 0.06, 2600); this.noise(0.15, 0.15, 6000); },
  dart()    { this.noise(0.06, 0.25, 1200); this.tone(1800, 0.05, 'sine', 0.04, 900); },
  hit()     { this.tone(220, 0.12, 'square', 0.07, 90); this.noise(0.1, 0.15, 800); },
  hurt()    { this.tone(320, 0.28, 'sawtooth', 0.1, 70); },
  collect() { this.tone(880, 0.07, 'square', 0.04); this.tone(1320, 0.1, 'square', 0.04, 0, 0.06); },
  jump()    { this.tone(300, 0.1, 'square', 0.035, 620); },
  land()    { this.tone(150, 0.08, 'sine', 0.08, 80); },
  throw()   { this.noise(0.1, 0.12, 900); },
  toss()    { this.tone(600, 0.08, 'triangle', 0.05, 300); },
  zap()     { this.tone(1500, 0.12, 'sawtooth', 0.035, 300); },
  crack()   { this.noise(0.3, 0.2, 4200); this.tone(2000, 0.2, 'sine', 0.03, 3200); },
  shatter() { this.noise(0.25, 0.3, 5200); },
  smoke()   { this.noise(0.5, 0.3, 600); },
  slide()   { this.noise(0.6, 0.15, 1500); },
  pop()     { this.tone(400, 0.1, 'sine', 0.08, 1200); },
  bossHit() { this.tone(180, 0.15, 'square', 0.09, 90); this.noise(0.12, 0.2, 1500); },
  boss()    { this.tone(110, 0.7, 'sawtooth', 0.12, 55); this.tone(165, 0.7, 'square', 0.05, 80); },
  powerup() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.14, 'square', 0.05, 0, i * 0.08)); },
  victory() { [392, 523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.2, 'triangle', 0.08, 0, i * 0.1)); },
  gameover(){ [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.08, 0, i * 0.18)); },
};
