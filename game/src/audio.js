// audio.js — all sound is procedural WebAudio: filtered noise whooshes,
// sine-thump hits, a metallic block clink, the round bell, a KO boom, and a
// simple looping bass-and-hat groove. Nothing is loaded; the context only
// starts after the first key press (browser autoplay rules), and every call
// is safe before that.

export class SoundFX {
  constructor() {
    this.ctx = null;
    this.musicTimer = null;
    this.step = 0;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    }
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      this.startMusic();
      return true;
    } catch {
      return false;
    }
  }

  tone(freq, dur, { type = 'sine', gain = 0.3, slideTo = null, delay = 0 } = {}) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur, { freq = 1200, gain = 0.2, q = 1, delay = 0 } = {}) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.value = gain;
    src.connect(filter).connect(g).connect(this.master);
    src.start(t0);
  }

  whoosh() { this.noise(0.13, { freq: 900, gain: 0.12, q: 0.8 }); }
  hitLight() { this.tone(160, 0.09, { type: 'triangle', gain: 0.5, slideTo: 60 }); this.noise(0.06, { freq: 2200, gain: 0.16 }); }
  hitHeavy() { this.tone(110, 0.18, { type: 'triangle', gain: 0.7, slideTo: 38 }); this.noise(0.11, { freq: 1500, gain: 0.24 }); }
  block() { this.tone(2400, 0.07, { type: 'square', gain: 0.1, slideTo: 1800 }); this.noise(0.05, { freq: 3400, gain: 0.1 }); }
  jump() { this.tone(280, 0.12, { type: 'sine', gain: 0.12, slideTo: 520 }); }
  bell() { this.tone(1244, 0.5, { type: 'sine', gain: 0.22 }); this.tone(1866, 0.34, { type: 'sine', gain: 0.1, delay: 0.01 }); }
  ko() {
    this.tone(90, 0.7, { type: 'sawtooth', gain: 0.5, slideTo: 30 });
    this.noise(0.5, { freq: 300, gain: 0.4, q: 0.5 });
    this.tone(1244, 0.4, { type: 'sine', gain: 0.16, delay: 0.25 });
  }

  // A moody two-bar loop: deep bass pulse with a soft hat, scheduled ahead.
  startMusic() {
    const bassLine = [55, 0, 55, 0, 65.4, 0, 55, 0, 49, 0, 49, 0, 73.4, 0, 82.4, 0];
    const tick = () => {
      if (!this.ctx) return;
      const note = bassLine[this.step % bassLine.length];
      if (note) this.tone(note, 0.22, { type: 'triangle', gain: 0.16 });
      if (this.step % 2 === 0) this.noise(0.03, { freq: 6000, gain: 0.03 });
      this.step++;
    };
    this.musicTimer = setInterval(tick, 214);
  }
}
