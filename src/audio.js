// Cadenza — WebAudio score and effects. Everything is synthesised at runtime.

const SEMI = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22]; // minor pentatonic, two octaves

// Two-bar drum patterns per intensity (32 sixteenths).
const DRUMS = {
  1: { kick: [0, 16], rim: [8, 24], hat: [4, 12, 20, 28], taiko: [] },
  2: { kick: [0, 14, 16, 30], rim: [8, 24], hat: [2, 6, 12, 14, 20, 22, 28, 30], taiko: [] },
  3: { kick: [0, 6, 16, 20], rim: [8, 12, 24, 28], hat: [1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23, 25, 27, 29, 31], taiko: [] },
  4: { kick: [0, 4, 7, 16, 20, 23], rim: [2, 10, 18, 26], hat: [1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23, 25, 27, 29, 31], taiko: [0, 16] },
  5: { kick: [0, 3, 6, 8, 11, 14, 16, 19, 22, 24, 27, 30], rim: [4, 12, 20, 28], hat: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31], taiko: [0, 8, 16, 24] },
};

const BASS_LINES = {
  1: [[0, 0, 6], [8, 0, 4], [16, 3, 6], [24, 2, 6]],
  2: [[0, 0, 3], [6, 0, 2], [8, 2, 3], [14, 4, 2], [16, 3, 3], [22, 3, 2], [24, 1, 3], [30, 2, 2]],
  3: [[0, 0, 2], [3, 0, 2], [6, 2, 2], [8, 1, 4], [14, 4, 2], [16, 0, 2], [19, 3, 2], [22, 2, 2], [24, 4, 4], [30, 1, 2]],
  4: [[0, 0, 2], [2, 0, 2], [4, 3, 2], [6, 0, 2], [8, 2, 4], [14, 1, 2], [16, 0, 2], [18, 4, 2], [20, 3, 2], [22, 2, 2], [24, 1, 6], [30, 0, 2]],
  5: [[0, 0, 2], [2, 0, 2], [3, 4, 1], [4, 2, 2], [6, 0, 2], [8, 3, 2], [10, 4, 2], [11, 2, 1], [12, 1, 4], [16, 0, 2], [18, 3, 2], [20, 4, 2], [22, 2, 2], [24, 1, 2], [26, 3, 2], [28, 4, 2], [30, 2, 2]],
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Sound {
  constructor() {
    this.ctx = null;
    this.ready = false;
    this.muted = false;
    this.volume = 0.8;
    this.onStep = null;
    this.song = null;
    this.timer = null;
    this.offset = 0; // seconds to subtract from ctx.currentTime for judging
    this._step = 0;
    this._nextTime = 0;
    this._drone = null;
  }

  get supported() { return typeof window !== 'undefined' && !!(window.AudioContext || window.webkitAudioContext); }

  init() {
    if (this.ready || !this.supported) return false;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    const ctx = new Ctx({ latencyHint: 'interactive' });
    this.ctx = ctx;

    this.master = ctx.createGain();
    this.master.gain.value = this.volume;
    this.comp = ctx.createDynamicsCompressor();
    this.comp.threshold.value = -16;
    this.comp.knee.value = 22;
    this.comp.ratio.value = 6;
    this.comp.attack.value = 0.004;
    this.comp.release.value = 0.22;
    this.master.connect(this.comp);
    this.comp.connect(ctx.destination);

    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = 0.62;
    this.musicBus.connect(this.master);

    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = 0.95;
    this.sfxBus.connect(this.master);

    // reverb-ish send: short feedback delay for space without an impulse response
    this.space = ctx.createDelay(1.0);
    this.space.delayTime.value = 0.19;
    this.spaceFb = ctx.createGain();
    this.spaceFb.gain.value = 0.3;
    this.spaceWet = ctx.createGain();
    this.spaceWet.gain.value = 0.3;
    const damp = ctx.createBiquadFilter();
    damp.type = 'lowpass'; damp.frequency.value = 2400;
    this.space.connect(damp); damp.connect(this.spaceFb); this.spaceFb.connect(this.space);
    damp.connect(this.spaceWet); this.spaceWet.connect(this.master);

    // white noise buffer
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noise = buf;

    this.ready = true;
    this._outLatency = (ctx.outputLatency || ctx.baseLatency || 0.015);
    return true;
  }

  now() { return this.ctx ? this.ctx.currentTime : 0; }

  // Audio time at which the player actually hears what is playing now.
  heardNow() { return this.now() - (this._outLatency || 0.015); }

  setVolume(v) {
    this.volume = clamp(v, 0, 1);
    if (this.master) this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.now(), 0.05);
  }

  setMuted(m) {
    this.muted = !!m;
    if (this.master) this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.now(), 0.05);
  }

  async resume() {
    if (this.ctx && this.ctx.state !== 'running') { try { await this.ctx.resume(); } catch (e) { /* ignore */ } }
  }

  suspend() {
    if (this.ctx && this.ctx.state === 'running') { try { this.ctx.suspend(); } catch (e) { /* ignore */ } }
  }

  // ---------------- voices ----------------
  _gain(t, peak, attack, decay, dest) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    g.connect(dest || this.musicBus);
    return g;
  }

  _noise(t, dur, filterType, freq, q, peak, dest) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.playbackRate.value = 1;
    const f = this.ctx.createBiquadFilter();
    f.type = filterType; f.frequency.value = freq; f.Q.value = q;
    const g = this._gain(t, peak, 0.002, dur, dest);
    src.connect(f); f.connect(g);
    src.start(t, Math.random() * 1.5, dur + 0.05);
    src.stop(t + dur + 0.05);
    return g;
  }

  kick(t, gain = 1) {
    const o = this.ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(132, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.11);
    const g = this._gain(t, 0.9 * gain, 0.004, 0.3);
    o.connect(g); o.start(t); o.stop(t + 0.4);
    this._noise(t, 0.03, 'bandpass', 180, 1, 0.1);
  }

  rim(t, gain = 1) {
    this._noise(t, 0.055, 'bandpass', 2100, 6, 0.34 * gain);
    const o = this.ctx.createOscillator();
    o.type = 'triangle'; o.frequency.setValueAtTime(420, t);
    o.frequency.exponentialRampToValueAtTime(240, t + 0.05);
    const g = this._gain(t, 0.16 * gain, 0.002, 0.07);
    o.connect(g); o.start(t); o.stop(t + 0.12);
  }

  hat(t, gain = 1, open = false) {
    this._noise(t, open ? 0.11 : 0.032, 'highpass', 8200, 0.7, 0.11 * gain);
  }

  taiko(t) {
    const o = this.ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(96, t);
    o.frequency.exponentialRampToValueAtTime(38, t + 0.24);
    const g = this._gain(t, 0.75, 0.006, 0.55);
    o.connect(g); o.start(t); o.stop(t + 0.8);
    this._noise(t, 0.1, 'lowpass', 380, 0.8, 0.22);
  }

  bass(t, freq, dur, gain = 1) {
    const o = this.ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(freq, t);
    const o2 = this.ctx.createOscillator();
    o2.type = 'sine'; o2.frequency.setValueAtTime(freq / 2, t);
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(680, t);
    f.frequency.exponentialRampToValueAtTime(220, t + dur);
    f.Q.value = 3;
    const g = this._gain(t, 0.3 * gain, 0.012, dur + 0.08);
    o.connect(f); o2.connect(f); f.connect(g);
    o.start(t); o.stop(t + dur + 0.2); o2.start(t); o2.stop(t + dur + 0.2);
  }

  pad(t, freqs, dur) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.1, t + dur * 0.45);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 900; f.Q.value = 0.6;
    g.connect(f); f.connect(this.musicBus);
    f.connect(this.space);
    freqs.forEach((fr, i) => {
      const o = this.ctx.createOscillator();
      o.type = i % 2 ? 'sawtooth' : 'triangle';
      o.frequency.value = fr * (1 + (i - 1) * 0.0025);
      o.detune.value = (i - 1) * 6;
      o.connect(g); o.start(t); o.stop(t + dur + 0.1);
    });
  }

  bell(t, freq, gain = 1, dur = 1.8) {
    const car = this.ctx.createOscillator();
    car.type = 'sine'; car.frequency.value = freq;
    const mod = this.ctx.createOscillator();
    mod.type = 'sine'; mod.frequency.value = freq * 2.01;
    const modGain = this.ctx.createGain();
    modGain.gain.setValueAtTime(freq * 1.6, t);
    modGain.gain.exponentialRampToValueAtTime(freq * 0.06, t + dur * 0.5);
    mod.connect(modGain); modGain.connect(car.frequency);
    const g = this._gain(t, 0.22 * gain, 0.004, dur);
    car.connect(g); g.connect(this.space);
    car.start(t); mod.start(t); car.stop(t + dur + 0.1); mod.stop(t + dur + 0.1);
  }

  // ---------------- effects ----------------
  windup(t, kind = 'slash') {
    // a breath of air pulled inward, so the ear knows a blow is coming
    const dur = kind === 'heavy' ? 0.5 : kind === 'crimson' ? 0.32 : 0.26;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass'; f.Q.value = 2.6;
    f.frequency.setValueAtTime(kind === 'crimson' ? 3200 : 1500, t);
    f.frequency.exponentialRampToValueAtTime(kind === 'crimson' ? 900 : 520, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(kind === 'crimson' ? 0.11 : 0.075, t + dur * 0.75);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.sfxBus);
    src.start(t, Math.random(), dur + 0.08); src.stop(t + dur + 0.08);
    if (kind === 'crimson') {
      const o = this.ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(70, t);
      o.frequency.exponentialRampToValueAtTime(140, t + dur);
      const og = this.ctx.createGain();
      og.gain.setValueAtTime(0.0001, t);
      og.gain.exponentialRampToValueAtTime(0.07, t + dur * 0.8);
      og.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(og); og.connect(this.sfxBus);
      o.start(t); o.stop(t + dur + 0.05);
    }
  }

  swing(t, kind = 'slash') {
    const dur = kind === 'heavy' ? 0.3 : kind === 'crimson' ? 0.22 : 0.16;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass'; f.Q.value = 1.6;
    const f0 = kind === 'crimson' ? 2600 : 900;
    f.frequency.setValueAtTime(f0 * 0.6, t);
    f.frequency.exponentialRampToValueAtTime(f0 * 2.6, t + dur);
    const g = this._gain(t, kind === 'crimson' ? 0.3 : 0.2, 0.02, dur, this.sfxBus);
    src.connect(f); f.connect(g);
    src.start(t, Math.random(), dur + 0.1); src.stop(t + dur + 0.1);
  }

  parry(t, perfect = false) {
    const base = perfect ? 1180 : 940;
    this.bell(t, base, perfect ? 1.15 : 0.7, perfect ? 1.5 : 0.9);
    this.bell(t + 0.008, base * 1.5, perfect ? 0.55 : 0.3, 0.9);
    this._noise(t, 0.09, 'bandpass', 3400, 1.4, 0.4, this.sfxBus);
    this._noise(t, 0.03, 'highpass', 7000, 0.8, 0.3, this.sfxBus);
    if (perfect) {
      this.bell(t + 0.06, base * 2.0, 0.32, 0.8);
      this.bell(t + 0.12, base * 2.99, 0.2, 0.7);
    }
  }

  guard(t) {
    this._noise(t, 0.1, 'lowpass', 900, 1, 0.35, this.sfxBus);
    const o = this.ctx.createOscillator();
    o.type = 'square'; o.frequency.setValueAtTime(180, t);
    o.frequency.exponentialRampToValueAtTime(120, t + 0.09);
    const g = this._gain(t, 0.16, 0.002, 0.1, this.sfxBus);
    o.connect(g); o.start(t); o.stop(t + 0.16);
  }

  hurt(t) {
    const o = this.ctx.createOscillator();
    o.type = 'sine'; o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(52, t + 0.3);
    const g = this._gain(t, 0.8, 0.003, 0.5, this.sfxBus);
    o.connect(g); o.start(t); o.stop(t + 0.7);
    this._noise(t, 0.16, 'lowpass', 1400, 0.7, 0.5, this.sfxBus);
    this._noise(t + 0.01, 0.4, 'bandpass', 300, 0.6, 0.16, this.sfxBus);
  }

  whiff(t) {
    this._noise(t, 0.12, 'bandpass', 620, 1.2, 0.18, this.sfxBus);
  }

  step(t) {
    this._noise(t, 0.2, 'bandpass', 420, 0.8, 0.22, this.sfxBus);
    this._noise(t + 0.02, 0.1, 'highpass', 2600, 0.7, 0.1, this.sfxBus);
  }

  chime(t, deg = 0, root = 55) {
    const f = root * Math.pow(2, SEMI[deg % SEMI.length] / 12);
    this.bell(t, f * 4, 0.5, 2.2);
  }

  gong(t) {
    [1, 1.51, 2.03, 2.71].forEach((r, i) => this.bell(t + i * 0.004, 110 * r, 0.9 / (i + 1), 4.5));
    this._noise(t, 0.6, 'lowpass', 1200, 0.6, 0.14, this.sfxBus);
  }

  ui(t) {
    this.bell(t, 1600, 0.16, 0.35);
  }

  riser(t, dur = 1.6) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise; src.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass'; f.Q.value = 3;
    f.frequency.setValueAtTime(300, t);
    f.frequency.exponentialRampToValueAtTime(4200, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.12, t + dur * 0.85);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.sfxBus);
    src.start(t); src.stop(t + dur + 0.05);
  }

  // ---------------- score ----------------
  startSong(def) {
    if (!this.ready) return;
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    this.stopSong();
    this.song = def;
    this.stepDur = 60 / def.bpm / 4;
    this._step = 0;
    this._nextTime = this.now() + 0.12;
    this._drone = this.ctx.createOscillator();
    this._drone.type = 'sine';
    this._drone.frequency.value = def.root / 2;
    const dg = this.ctx.createGain();
    dg.gain.value = 0.0001;
    dg.gain.setTargetAtTime(0.06, this.now(), 1.2);
    this._drone.connect(dg); dg.connect(this.musicBus);
    this._drone.start(); this._droneGain = dg;

    this.timer = setInterval(() => this._tick(), 25);
    this._tick();
  }

  stopSong() {
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    if (this._drone) {
      try {
        this._droneGain.gain.setTargetAtTime(0.0001, this.now(), 0.3);
        this._drone.stop(this.now() + 0.8);
      } catch (e) { /* ignore */ }
      this._drone = null;
    }
    this.song = null;
  }

  get stepDuration() { return this.stepDur || 0.12; }

  _tick() {
    if (!this.ctx || !this.song) return;
    const horizon = this.now() + 0.14;
    let guard = 0;
    while (this._nextTime < horizon && guard++ < 64) {
      const t = this._nextTime;
      const s = this._step % 32;
      const loop = Math.floor(this._step / 32);
      this._scheduleMusic(s, loop, t);
      if (this.onStep) this.onStep(this._step, t);
      this._step++;
      this._nextTime += this.stepDur;
    }
  }

  _scheduleMusic(s, loop, t) {
    const def = this.song;
    const d = DRUMS[clamp(def.intensity || 1, 1, 5)];
    const fill = (loop % 8 === 7);

    if (d.kick.includes(s)) this.kick(t, s === 0 ? 1 : 0.82);
    if (d.rim.includes(s)) this.rim(t, 1);
    if (d.hat.includes(s)) this.hat(t, s % 4 === 0 ? 0.9 : 0.55, s === 30 && fill);
    if (d.taiko.includes(s)) this.taiko(t);

    // extra fill every eighth loop
    if (fill && (s === 28 || s === 29 || s === 30 || s === 31)) this.rim(t, 0.5 + (s - 28) * 0.16);

    const line = BASS_LINES[clamp(def.intensity || 1, 1, 5)];
    for (const [bs, deg, len] of line) {
      if (bs === s) {
        const f = def.root * Math.pow(2, SEMI[deg % SEMI.length] / 12);
        this.bass(t, f, len * this.stepDur, 0.95);
      }
    }

    if (s === 0 && loop % 2 === 0) {
      const r = def.root;
      this.pad(t, [r * 2, r * 3, r * 2 * Math.pow(2, 7 / 12), r * 4], this.stepDur * 32 * 1.05);
    }

    const motif = def.motif || [0, 2, 4, 2];
    if (s % 4 === 0 && s < 16) {
      const idx = Math.floor(s / 4);
      if (motif[idx] !== undefined && (loop % 2 === 1 || idx === 0)) {
        const f = def.root * Math.pow(2, SEMI[motif[idx] % SEMI.length] / 12) * 4;
        this.bell(t, f, 0.3, 2.4);
      }
    }
  }
}

export const SFX = new Sound();
