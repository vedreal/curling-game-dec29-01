// All sound is synthesized with WebAudio: no audio files, no network.
// Granite rumble follows the sliding stone's speed, collisions clack at
// their impact power, brooms swish, and a scored end gets a small chime
// over a hush of crowd noise. M mutes; nothing plays before a gesture.

export class RinkAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.slideGain = null;
    this.sweepGain = null;
  }

  ensureStarted() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.85;
    this.master.connect(this.ctx.destination);
    this.slideGain = this.loopNoise(180, 'lowpass', 0);   // stone rumble
    this.sweepGain = this.loopNoise(2400, 'bandpass', 0); // broom swish
  }

  loopNoise(freq, type, gainValue) {
    const ctx = this.ctx;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {           // pinkish noise
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer; src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type; filter.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.value = gainValue;
    src.connect(filter).connect(gain).connect(this.master);
    src.start();
    return gain;
  }

  setSlide(speed, sweeping) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const rumble = this.muted ? 0 : Math.min(0.34, speed / 1400);
    this.slideGain.gain.setTargetAtTime(rumble, t, 0.08);
    this.sweepGain.gain.setTargetAtTime(this.muted || !sweeping ? 0 : 0.12, t, 0.05);
  }

  clack(power) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const gain = ctx.createGain();
    const vol = Math.min(0.9, 0.12 + power / 380);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1900 + power * 2, t);
    osc.frequency.exponentialRampToValueAtTime(720, t + 0.09);
    osc.connect(gain).connect(this.master);
    osc.start(t); osc.stop(t + 0.18);
  }

  release() { this.blip(520, 0.07, 0.10); }
  uiClick() { this.blip(880, 0.05, 0.06); }

  blip(freq, seconds, vol) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    const osc = ctx.createOscillator();
    osc.type = 'triangle'; osc.frequency.value = freq;
    osc.connect(gain).connect(this.master);
    osc.start(t); osc.stop(t + seconds + 0.02);
  }

  scoreChime(points) {
    if (!this.ctx || this.muted) return;
    const notes = [523, 659, 784, 1047];
    for (let i = 0; i <= Math.min(3, points); i++) {
      setTimeout(() => this.blip(notes[i], 0.34, 0.13), i * 115);
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) this.setSlide(0, false);
    return this.muted;
  }
}
