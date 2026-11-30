// Ember Clash — procedural WebAudio: every sound and the music loop are
// synthesized at run time. No audio files, no network. One job: make noise.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this._musicTimer = null;
    this._step = 0;
  }

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this._master = this.ctx.createGain();
      this._master.gain.value = 0.5;
      this._master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this._master) this._master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  _noiseBurst(duration, filterFreq, gain, type = 'lowpass') {
    if (!this.ctx || this.muted) return;
    const len = Math.floor(this.ctx.sampleRate * duration);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = type;
    filt.frequency.value = filterFreq;
    const g = this.ctx.createGain();
    g.gain.value = gain;
    src.connect(filt).connect(g).connect(this._master);
    src.start();
  }

  _tone(freq, duration, type, gain, slideTo) {
    if (!this.ctx || this.muted) return;
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, this.ctx.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, this.ctx.currentTime + duration);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, this.ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
    o.connect(g).connect(this._master);
    o.start();
    o.stop(this.ctx.currentTime + duration);
  }

  jab() { this._noiseBurst(0.07, 2400, 0.5, 'bandpass'); this._tone(190, 0.08, 'square', 0.18, 90); }
  heavy() { this._noiseBurst(0.14, 1200, 0.7); this._tone(120, 0.18, 'sawtooth', 0.3, 45); }
  block() { this._tone(520, 0.06, 'triangle', 0.22, 380); }
  jump() { this._tone(280, 0.12, 'sine', 0.15, 520); }
  special() { this._noiseBurst(0.3, 3200, 0.5, 'highpass'); this._tone(660, 0.3, 'sawtooth', 0.2, 110); }
  ko() { this._noiseBurst(0.5, 500, 0.9); this._tone(70, 0.6, 'sine', 0.5, 28); }
  round() { this._tone(440, 0.12, 'square', 0.2); setTimeout(() => this._tone(660, 0.2, 'square', 0.2), 130); }
  select() { this._tone(700, 0.07, 'triangle', 0.2, 900); }

  startMusic() {
    if (!this.ctx || this._musicTimer) return;
    // Simple driving bassline + hats, scheduled every 8th note at 132 BPM.
    const bass = [55, 0, 55, 0, 65.4, 0, 55, 0, 49, 0, 49, 0, 58.3, 0, 73.4, 0];
    const stepMs = (60 / 132 / 2) * 1000;
    this._musicTimer = setInterval(() => {
      if (this.muted || !this.ctx) return;
      const f = bass[this._step % bass.length];
      if (f) this._tone(f, 0.16, 'triangle', 0.10);
      if (this._step % 4 === 2) this._noiseBurst(0.03, 8000, 0.06, 'highpass');
      this._step++;
    }, stepMs);
  }

  stopMusic() {
    if (this._musicTimer) { clearInterval(this._musicTimer); this._musicTimer = null; }
  }
}
