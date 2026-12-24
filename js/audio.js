// All sound is synthesised live with WebAudio: no samples, no recordings.
// "Rack and Ruin" (the Thriller Attack number) is an original composition in E minor:
// a chromatic blue-note bass riff, then a chorus over Em9 - C9 - F9 - B7#9 with a theremin tune.
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
const N = { C: 0, 'C#': 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, Bb: 10, B: 11 };
const n = (s) => { const m = /^([A-G][#b]?)(-?\d)$/.exec(s); return N[m[1]] + (Number(m[2]) + 1) * 12; };

// step: [16th, note, length in 16ths]
const RIFF = [
  [[0, 'E1', 2], [3, 'E2', 1], [4, 'E1', 1], [6, 'G1', 1], [7, 'A1', 1], [8, 'Bb1', 2], [10, 'B1', 1], [11, 'D2', 2], [14, 'E2', 1]],
  [[0, 'E1', 2], [3, 'E2', 1], [4, 'E1', 1], [6, 'D2', 1], [8, 'B1', 2], [10, 'Bb1', 1], [11, 'A1', 1], [12, 'G1', 1], [14, 'F#1', 1], [15, 'F1', 1]],
];
const CHANGES = [
  { root: 'E1', ch: ['G3', 'B3', 'D4', 'F#4'], brass: ['E4', 'G4', 'B4', 'D5'] },
  { root: 'C1', ch: ['G3', 'Bb3', 'D4', 'E4'], brass: ['E4', 'G4', 'Bb4', 'D5'] },
  { root: 'F1', ch: ['A3', 'C4', 'Eb4', 'G4'], brass: ['F4', 'A4', 'C5', 'Eb5'] },
  { root: 'B0', ch: ['A3', 'B3', 'D#4', 'D4'], brass: ['D#4', 'A4', 'B4', 'D5'] },
];
const TUNE = [
  [[0, 'B4', 6], [6, 'G4', 2], [8, 'E5', 6], [14, 'D5', 2]],
  [[0, 'D5', 4], [4, 'C5', 2], [6, 'Bb4', 6], [12, 'G4', 4]],
  [[0, 'A4', 6], [6, 'C5', 2], [8, 'Eb5', 6], [14, 'C5', 2]],
  [[0, 'D5', 4], [4, 'B4', 4], [8, 'A4', 2], [10, 'F#4', 2], [12, 'D#4', 4]],
];
const COUNTER = [
  [[2, 'E5', 1], [4, 'G5', 1], [6, 'F#5', 1], [8, 'E5', 2]], [[2, 'E5', 1], [4, 'D5', 1], [6, 'C5', 1], [8, 'Bb4', 2]],
  [[2, 'F5', 1], [4, 'G5', 1], [6, 'F5', 1], [8, 'Eb5', 2]], [[2, 'F#5', 1], [4, 'A5', 1], [6, 'F#5', 1], [8, 'D#5', 2], [12, 'B5', 3]],
];

export const SONG_BPM = 118;
// The number is 2 bars of intro, 14 bars of dance and a 1-bar finale.
export const SONG = { intro: 8, dance: 56, finale: 4 };

export class Audio {
  constructor() { this.ctx = null; this.muted = false; this.track = null; this.fallback = 0; this.t0 = 0; }

  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    this._build(new AC());
    this.timer = setInterval(() => this._pump(), 25);
    if (this.track) this.play(this.track.name);
  }
  _build(c) {
    this.ctx = c;
    this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : .85;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = .004; comp.release.value = .18;
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -5; lim.knee.value = 2; lim.ratio.value = 20; lim.attack.value = .001; lim.release.value = .08;
    const trim = c.createGain(); trim.gain.value = .8; this.master.connect(comp).connect(lim).connect(trim).connect(c.destination);
    this.music = c.createGain(); this.music.gain.value = .62; this.music.connect(this.master);
    this.fx = c.createGain(); this.fx.gain.value = .8; this.fx.connect(this.master);
    const len = c.sampleRate * 2.2, ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2.6; }
    this.verb = c.createConvolver(); this.verb.buffer = ir; const vg = c.createGain(); vg.gain.value = .32; this.verb.connect(vg).connect(this.master);
    const nl = c.sampleRate * 2; this.noiseBuf = c.createBuffer(1, nl, c.sampleRate); const nd = this.noiseBuf.getChannelData(0); for (let i = 0; i < nl; i++) nd[i] = Math.random() * 2 - 1;
  }
  mute(v) { this.muted = v; if (this.ctx) this.master.gain.setTargetAtTime(v ? 0 : .85, this.ctx.currentTime, .02); }
  pause(p) { if (!this.ctx) return; if (p) this.ctx.suspend(); else this.ctx.resume(); }
  get running() { return this.ctx && this.ctx.state === 'running'; }

  // ---------- sequencer ----------
  play(name, delay = .08) {
    const T = TRACKS[name]; this.stop(); this.track = { name, T, step: 0, bus: null }; this.fallback = -delay; this.live = !!this.running;
    if (this.ctx) { const b = this.track.bus = this.ctx.createGain(); b.connect(this.music); this.t0 = this.ctx.currentTime + delay; }
  }
  stop(fade = .15) { const t = this.track; this.track = null; if (t?.bus) { t.bus.gain.setTargetAtTime(0, this.ctx.currentTime, fade / 3); setTimeout(() => t.bus.disconnect(), fade * 1000 + 2500); } }
  // `fallback` shadows the audio clock, so the dance carries on if audio is blocked or interrupted.
  tick(dt) {
    const tr = this.track; if (!tr) return;
    if (this.live && this.running) { this.fallback = this.ctx.currentTime - this.t0; this.stall = 0; return; }
    if (this.live && (this.stall = (this.stall || 0) + dt) < .5) return;
    this.live = false; this.fallback += dt;
    if (this.running && tr.bus) { this.live = true; this.t0 = this.ctx.currentTime - this.fallback; tr.step = Math.max(0, Math.ceil(this.fallback / (15 / tr.T.bpm))); }
  }
  // Beat position of whatever is playing, locked to the audio clock when there is one.
  beat() { if (!this.track) return 0; const s = this.live ? this.ctx.currentTime - this.t0 - (this.ctx.outputLatency || 0) : this.fallback; return s * this.track.T.bpm / 60; }
  _pump() {
    const tr = this.track; if (!tr || !this.running || !this.live || !tr.bus) return;
    const s16 = 15 / tr.T.bpm; let guard = 0;
    while (this.t0 + tr.step * s16 < this.ctx.currentTime + .14 && guard++ < 24) {
      const at = this.t0 + tr.step * s16, total = tr.T.bars * 16;
      if (at > this.ctx.currentTime - .03 && (tr.T.loop || tr.step < total)) { const st = tr.step % total; tr.T.fn(this, Math.floor(st / 16), st % 16, at, s16, this.intensity || 0); }
      tr.step++;
    }
  }

  // ---------- voices ----------
  env(t, a, peak, d, dest, sus = 0) { const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(Math.max(.0001, sus || .0001), t + a + d); g.connect(dest); return g; }
  osc(type, f, t, end, dest, det = 0) { const o = this.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = det; o.connect(dest); o.start(t); o.stop(end); return o; }
  noise(t, end, dest) { const s = this.ctx.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true; s.connect(dest); s.start(t, Math.random() * 1.5); s.stop(end); return s; }
  filt(type, f, q, dest) { const b = this.ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(dest); return b; }
  get bus() { return this.track?.bus || this.music; }
  send(node, amt = 1) { const g = this.ctx.createGain(); g.gain.value = amt; node.connect(g).connect(this.verb); return node; }

  bass(m, t, d, v = .5, bright = 1) {
    const g = this.env(t, .005, v * .7, d + .06, this.bus), f = this.filt('lowpass', 200, 6, g), h = hz(m);
    f.frequency.setValueAtTime(260 + 1500 * bright, t); f.frequency.exponentialRampToValueAtTime(170, t + d * .9 + .05);
    this.osc('sawtooth', h, t, t + d + .1, f); this.osc('square', h, t, t + d + .1, f, 7); this.osc('sine', h, t, t + d + .1, g);
  }
  kick(t, v = .95) { const g = this.env(t, .002, v, .3, this.bus), o = this.osc('sine', 150, t, t + .34, g); o.frequency.exponentialRampToValueAtTime(43, t + .11); const c = this.env(t, .001, v * .3, .02, this.bus); this.noise(t, t + .03, this.filt('highpass', 2500, .5, c)); }
  snare(t, v = .55) { v *= 1.45;
    // Big gated-room snare.
    const g = this.ctx.createGain(); g.gain.setValueAtTime(v, t); g.gain.linearRampToValueAtTime(v * .42, t + .05); g.gain.setValueAtTime(v * .36, t + .15); g.gain.linearRampToValueAtTime(0, t + .19); g.connect(this.bus);
    this.noise(t, t + .2, this.filt('bandpass', 1900, .55, g)); const b = this.env(t, .001, v * .8, .11, this.bus); const o = this.osc('triangle', 230, t, t + .13, b); o.frequency.exponentialRampToValueAtTime(150, t + .1); this.send(g, .35);
  }
  hat(t, v = .14, d = .035) { v *= 2.1; const g = this.env(t, .001, v, d, this.bus); this.noise(t, t + d + .02, this.filt('highpass', 7800, .8, g)); }
  clap(t, v = .4) { v *= 1.9; for (const o of [0, .011, .023]) { const g = this.env(t + o, .001, v, o > .02 ? .13 : .012, this.bus); this.noise(t + o, t + o + .16, this.filt('bandpass', 1350, 1.4, g)); if (o > .02) this.send(g, .5); } }
  tom(t, f, v = .6) { const g = this.env(t, .002, v, .24, this.bus), o = this.osc('sine', f * 1.7, t, t + .28, g); o.frequency.exponentialRampToValueAtTime(f, t + .08); this.send(g, .3); }
  bell(t, v = .16) { v *= 1.6; const g = this.env(t, .001, v, .11, this.bus), f = this.filt('bandpass', 900, 2, g); this.osc('square', 562, t, t + .13, f); this.osc('square', 845, t, t + .13, f); }
  brass(ms, t, d, v = .13, fall = 0) { v *= 1.35;
    const g = this.ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .018); g.gain.setValueAtTime(v * .8, t + d * .8); g.gain.linearRampToValueAtTime(0, t + d + .05); g.connect(this.bus); this.send(g, .5);
    const f = this.filt('lowpass', 700, 1.2, g); f.frequency.setValueAtTime(700, t); f.frequency.linearRampToValueAtTime(4200, t + .04); f.frequency.exponentialRampToValueAtTime(1400, t + d + .05);
    for (const m of ms) for (const c of [-9, 8]) { const o = this.osc('sawtooth', hz(m), t, t + d + .07, f, c); if (fall) o.frequency.exponentialRampToValueAtTime(hz(m) * .6, t + d + .05); }
  }
  organ(ms, t, d, v = .045) { const g = this.ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .03); g.gain.setValueAtTime(v, t + d - .03); g.gain.linearRampToValueAtTime(0, t + d + .04); const l = this.ctx.createOscillator(), lg = this.ctx.createGain(); l.frequency.value = 6.4; lg.gain.value = v * .28; l.connect(lg).connect(g.gain); l.start(t); l.stop(t + d + .05); g.connect(this.bus); this.send(g, .6); for (const m of ms) for (const [h, a] of [[1, 0], [2, 0], [3, 0], [.5, 0]]) this.osc('sine', hz(m) * h, t, t + d + .06, g, a); }
  strings(ms, t, d, v = .04) { v *= 1.6; const g = this.ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .16); g.gain.setValueAtTime(v, t + d - .1); g.gain.linearRampToValueAtTime(0, t + d + .15); const f = this.filt('lowpass', 2600, .4, g); g.connect(this.bus); this.send(g, .8); for (const m of ms) for (const c of [-12, 0, 11]) this.osc('sawtooth', hz(m), t, t + d + .18, f, c); }
  chop(ms, t, v = .09) { const g = this.env(t, .002, v * 4, .11, this.bus), f = this.filt('bandpass', 1900, .8, g); for (const m of ms) this.osc('sawtooth', hz(m + 12), t, t + .13, f, Math.random() * 8); }
  theremin(m, t, d, v = .13, from = null) {
    const g = this.ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .05); g.gain.setValueAtTime(v * .85, t + d * .82); g.gain.linearRampToValueAtTime(0, t + d + .05); g.connect(this.bus); this.send(g, .9);
    const o = this.osc('sine', hz(from ?? m), t, t + d + .07, g), o2g = this.ctx.createGain(); o2g.gain.value = .22; o2g.connect(g); const o2 = this.osc('triangle', hz(from ?? m) * 2, t, t + d + .07, o2g);
    o.frequency.exponentialRampToValueAtTime(hz(m), t + .07); o2.frequency.exponentialRampToValueAtTime(hz(m) * 2, t + .07);
    const l = this.ctx.createOscillator(), lg = this.ctx.createGain(); l.frequency.value = 6.1; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(26, t + Math.min(.3, d)); l.connect(lg); lg.connect(o.detune); lg.connect(o2.detune); l.start(t); l.stop(t + d + .07);
  }
  voice(f0, t, d, vowel = 'a', v = .2, slide = 1, dest = null) {
    const F = { a: [730, 1090, 2440], o: [470, 850, 2400], u: [320, 800, 2240] }[vowel]; const g = this.ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + Math.min(.05, d * .3)); g.gain.linearRampToValueAtTime(0, t + d); g.connect(dest || this.bus); this.send(g, .9);
    F.forEach((f, i) => { const b = this.filt('bandpass', f, 9, g), pre = this.ctx.createGain(); pre.gain.value = [2.4, 1.5, .6][i]; pre.connect(b); for (const c of [-14, 0, 13]) { const o = this.osc('sawtooth', f0, t, t + d + .02, pre, c); o.frequency.exponentialRampToValueAtTime(f0 * slide, t + d); } });
  }
  howl(t, v = .13) { const g = this.ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .5); g.gain.setValueAtTime(v, t + 1.5); g.gain.linearRampToValueAtTime(0, t + 2.6); g.connect(this.bus); this.send(g, 1.6); for (const [ty, k, a] of [['sine', 1, 1], ['triangle', 2.01, .25]]) { const p = this.ctx.createGain(); p.gain.value = a; p.connect(g); const o = this.osc(ty, 290 * k, t, t + 2.7, p); o.frequency.setValueAtTime(290 * k, t); o.frequency.exponentialRampToValueAtTime(610 * k, t + .55); o.frequency.setValueAtTime(610 * k, t + 1.3); o.frequency.exponentialRampToValueAtTime(330 * k, t + 2.6); } }
  creak(t, d = 1.3) { const g = this.ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.09, t + .15); g.gain.linearRampToValueAtTime(0, t + d); g.connect(this.bus); this.send(g, .8); const f = this.filt('bandpass', 1150, 7, g); const o = this.osc('sawtooth', 34, t, t + d, f); o.frequency.linearRampToValueAtTime(74, t + d * .6); o.frequency.linearRampToValueAtTime(40, t + d); f.frequency.linearRampToValueAtTime(1900, t + d * .7); }
  riser(t, d, v = .16) { const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + d); g.gain.linearRampToValueAtTime(0, t + d + .04); g.connect(this.bus); const f = this.filt('bandpass', 400, 2, g); f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(6000, t + d); this.noise(t, t + d + .05, f); }
  crash(t, v = .3) { const g = this.env(t, .002, v, 1.3, this.bus); this.noise(t, t + 1.4, this.filt('highpass', 4200, .4, g)); this.send(g, .4); }
  laugh(t, dest = null) { for (let i = 0; i < 8; i++) this.voice(148 * .955 ** i, t + i * .21 + i * i * .006, .17, i % 2 ? 'o' : 'a', .3 - i * .014, .8, dest); }

  // ---------- sound effects ----------
  get now() { return this.ctx.currentTime; }
  _s(fn) { if (!this.running) return; const b = this.track; const keep = b?.bus; if (b) b.bus = this.fx; else this._tmp = this.music; const m = this.music; if (!b) this.music = this.fx; try { fn(this.now); } finally { if (b) b.bus = keep; this.music = m; } }
  sweepNoise(t, d, f0, f1, v, q = 1.2, type = 'bandpass') { const g = this.env(t, d * .25, v, d * .75, this.bus), f = this.filt(type, f0, q, g); f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + d); this.noise(t, t + d + .02, f); return g; }
  tone(type, f0, f1, t, d, v, a = .003) { const g = this.env(t, a, v, d, this.bus), o = this.osc(type, f0, t, t + d + .03, g); o.frequency.exponentialRampToValueAtTime(f1, t + d); return g; }
  swing() { this._s((t) => { this.sweepNoise(t, .17, 900, 3600, .22); const g = this.tone('sawtooth', 130, 210, t, .17, .1); void g; }); }
  slash() { this._s((t) => { this.sweepNoise(t, .2, 5200, 700, .42, 1.5); this.tone('sawtooth', 1250, 130, t, .16, .16); this.tone('square', 320, 60, t, .13, .14); }); }
  punch(k = 1) { this._s((t) => { this.tone('sine', 190, 38, t, .3 * k, .85); this.sweepNoise(t, .1, 2400, 350, .5, .7); }); }
  boom(k = 1) { this._s((t) => { this.tone('sine', 105, 26, t, .85 * k, .95); const g = this.sweepNoise(t, .75 * k, 1100, 70, .75, .5, 'lowpass'); this.send(g, .5); }); }
  clang(v = 1) { this._s((t) => { for (const f of [317, 523, 811, 1267]) this.send(this.tone('square', f * (.9 + Math.random() * .2), f * .97, t, .22, .045 * v), .4); this.sweepNoise(t, .06, 5000, 1500, .2 * v); }); }
  step() { this._s((t) => { this.tone('sine', 85, 30, t, .32, .6); this.sweepNoise(t, .2, 500, 90, .3, .5, 'lowpass'); }); }
  servo() { this._s((t) => { this.tone('sawtooth', 70, 190, t, .5, .1, .08); this.tone('square', 140, 420, t, .5, .035, .08); }); }
  whoosh(d = .5) { this._s((t) => this.sweepNoise(t, d, 250, 1400, .45, .8)); }
  dash() { this._s((t) => this.sweepNoise(t, .2, 700, 4200, .25)); }
  jump() { this._s((t) => { this.tone('sine', 170, 420, t, .16, .16); this.sweepNoise(t, .2, 400, 1600, .16); }); }
  charge(d) { this._s((t) => { this.tone('sawtooth', 90, 900, t, d, .12, d * .8); this.tone('sine', 180, 1800, t, d, .12, d * .8); }); }
  beam(d) { this._s((t) => { const g = this.ctx.createGain(); g.gain.setValueAtTime(.2, t); g.gain.setValueAtTime(.2, t + d - .08); g.gain.linearRampToValueAtTime(0, t + d); g.connect(this.fx); const f = this.filt('lowpass', 2300, 4, g); for (const [ty, h] of [['sawtooth', 92], ['sawtooth', 93.7], ['square', 184]]) this.osc(ty, h, t, t + d, f); const ng = this.ctx.createGain(); ng.gain.value = .5; ng.connect(g); this.noise(t, t + d, this.filt('bandpass', 3000, .6, ng)); }); }
  launch() { this._s((t) => { this.sweepNoise(t, .4, 500, 2600, .3); this.tone('sawtooth', 240, 90, t, .25, .1); }); }
  roar() { this._s((t) => { for (const [f, d] of [[62, 0], [83, .03], [47, .05]]) this.voice(f, t + d, 1.5, 'a', .5, .55, this.fx); this.sweepNoise(t, 1.4, 900, 160, .3, .7); }); }
  powerdown() { this._s((t) => { this.tone('sawtooth', 520, 34, t, 1.3, .22); this.tone('square', 260, 20, t, 1.4, .1); }); }
  hurt() { this._s((t) => { this.tone('square', 300, 70, t, .2, .22); this.sweepNoise(t, .16, 1500, 200, .4); }); }
  catch_() { this._s((t) => { this.boom(.6); this.send(this.tone('triangle', 880, 860, t, .8, .18), .8); this.tone('square', 220, 218, t, .4, .1); }); }
  ready() { this._s((t) => { ['E5', 'G5', 'Bb5', 'B5'].forEach((x, i) => this.send(this.tone('triangle', hz(n(x)), hz(n(x)), t + i * .07, .22, .15), .6)); }); }
  summon(which) { this._s((t) => { const S = which === 'bender' ? ['E3', 'B3', 'E4', 'G4'] : ['G4', 'B4', 'D5', 'F#5']; S.forEach((x, i) => this.brass([n(x)], t + i * .06, .5 - i * .05, .16)); this.sweepNoise(t, .55, 300, 5000, .25); }); }
  ui() { this._s((t) => this.tone('triangle', 660, 880, t, .08, .16)); }
  servoClank() { this._s((t) => { this.tone('sine', 120, 50, t, .12, .35); this.tone('square', 400 + Math.random() * 500, 300, t, .05, .06); this.sweepNoise(t, .06, 4000, 1200, .14); }); }
  sting() { this._s((t) => { this.brass(['E3', 'G3', 'Bb3', 'E4'].map(n), t, .9, .16, 1); this.boom(.8); }); }
  evilLaugh() { this._s((t) => this.laugh(t, this.fx)); }
}

// ---------- the band ----------
function funk(a, bar, s, t, d, o = {}) {
  // Drums: heavy two and four, syncopated kick, ticking hats, off-beat cowbell.
  if ([0, 7, 10].includes(s) || (o.four && s % 4 === 0)) a.kick(t, s ? .8 : .95);
  if (s === 4 || s === 12) { a.snare(t); if (o.clap) a.clap(t, .32); }
  a.hat(t + (s % 2 ? d * .12 : 0), s % 4 === 2 ? .15 : s % 2 ? .05 : .09, s % 8 === 6 ? .12 : .03);
  if (o.bell && (s === 2 || s === 5 || s === 8 || s === 13)) a.bell(t, .1);
  if (o.fill && s >= 12) a.tom(t, [190, 160, 130, 95][s - 12]);
}
function vamp(a, bar, s, t, d) {
  for (const [st, nt, l] of RIFF[bar % 2]) if (st === s) a.bass(n(nt), t, l * d * .85, .46, nt.endsWith('2') ? 1.3 : .8);
  if ([2, 5, 10, 13].includes(s) || (s === 15 && bar % 2)) a.chop(['G3', 'B3', 'D4'].map(n), t, .1);
  if (bar % 4 === 3 && s === 14) a.brass(['F4', 'A4', 'C5'].map(n), t, d * 1.2, .1); if (bar % 4 === 0 && s === 0 && bar) a.brass(['E4', 'G4', 'B4'].map(n), t, d * 2, .12);
}
function chorus(a, bar, s, t, d, second) {
  const c = CHANGES[bar % 4], r = n(c.root), up = n(CHANGES[(bar + 1) % 4].root);
  const line = { 0: r, 3: r + 12, 4: r, 6: r + 7, 8: r, 10: r + 12, 12: r + 10, 14: up + (up > r ? -1 : 1) };
  if (line[s] !== undefined) a.bass(line[s], t, d * (s === 0 ? 1.8 : .9), .47, s === 3 || s === 10 ? 1.4 : .8);
  if (s === 0) { a.organ(c.ch.map(n), t, d * 15, .03); a.strings([n(c.ch[0]) + 12, n(c.ch[2]) + 12], t, d * 15.5, .024); }
  if ([0, 3, 6].includes(s)) a.brass(c.brass.map(n), t, d * (s === 6 ? 2 : 1), s ? .075 : .1); if (s === 14 && bar % 2) a.brass(c.brass.map((x) => n(x) + 1), t, d, .08);
  if ([2, 5, 10, 13].includes(s)) a.chop(c.ch.slice(0, 3).map(n), t, .07);
  TUNE[bar % 4].forEach(([st, nt, l], i, arr) => { if (st === s) a.theremin(n(nt), t, l * d * .97, .15, i ? n(arr[i - 1][1]) : n(nt) - 2); });
  if (second) COUNTER[bar % 4].forEach(([st, nt, l]) => { if (st === s) a.brass([n(nt), n(nt) - 12], t, l * d * .8, .07); });
}

export const TRACKS = {
  title: { bpm: 76, bars: 8, loop: true, fn(a, bar, s, t, d) {
    const c = [['E3', 'G3', 'B3'], ['E3', 'G3', 'C4'], ['F3', 'A3', 'C4'], ['D#3', 'F#3', 'B3']][Math.floor(bar / 2)], arp = [0, 1, 2, 1];
    if (s === 0 && bar % 2 === 0) { a.organ(c.map(n), t, d * 31, .028); a.bass(n(c[0]) - 24, t, d * 14, .28, .2); }
    if (s % 2 === 0) { const g = a.env(t, .004, .055, .5, a.bus); a.send(g, .9); a.osc('triangle', hz(n(c[arp[(s / 2) % 4]]) + 24 - (s % 8 === 6 ? 1 : 0)), t, t + .55, g); }
    if (bar === 3 && s === 8) a.howl(t, .07); if (bar === 7 && s === 0) a.creak(t, 1.6);
  } },
  battle: { bpm: 138, bars: 16, loop: true, fn(a, bar, s, t, d, k) {
    const sec = Math.floor(bar / 8), root = [0, 0, 1, 0, 0, 0, -4, -5][bar % 8], pat = [0, null, 0, 0, null, 0, 0, null, 12, null, 0, 0, null, 6, 5, null][s];
    if (pat !== null) a.bass(n('E1') + root + pat, t, d * .8, .4, .5 + k * .5);
    if (s % 8 === 0 || s === 6 || (k > .4 && s === 14)) a.kick(t, .85); if (s === 4 || s === 12) a.snare(t, .46); if (s % 2 === 0) a.hat(t, s % 4 ? .1 : .05); if (k > .7 && s % 2) a.hat(t, .05);
    if (bar % 8 === 7 && s >= 10 && s % 2 === 0) a.tom(t, 180 - s * 6);
    // Glonzo's motif: three notes, one of them a tritone.
    const mot = [[0, 'E3', 6], [6, 'F3', 2], [8, 'Bb3', 8]], alt = [[0, 'A3', 4], [4, 'G3', 4], [8, 'F3', 4], [12, 'D#3', 4]];
    if (bar % 4 < 2 ? bar % 2 === 0 : false) mot.forEach(([st, x, l]) => { if (st === s) a.brass([n(x), n(x) - 12], t, l * d * .9, .13); });
    if (sec === 1 && bar % 4 === 2) alt.forEach(([st, x, l]) => { if (st === s) a.brass([n(x) + 12, n(x)], t, l * d * .85, .1); });
    if (sec === 1 && s === 0 && bar % 2 === 0) a.strings(['E4', 'G4', 'Bb4'].map((x) => n(x) + root), t, d * 30, .026);
  } },
  thriller: { bpm: SONG_BPM, bars: 17, loop: false, fn(a, bar, s, t, d) {
    if (bar < 2) { // Fog rolls in
      if (bar === 0 && s === 0) { a.creak(t, 1.5); a.organ(['E2', 'B2', 'E3'].map(n), t, d * 30, .05); a.crash(t, .12); } if (bar === 0 && s === 6) a.howl(t, .15);
      if (s % 8 === 0) { a.kick(t, .7); a.tom(t, 62, .4); } if (s % 8 === 4 && bar) a.clap(t, .35); if (bar === 1 && s === 0) a.riser(t, d * 16); if (bar === 1 && s >= 12) { a.snare(t, .3 + (s - 12) * .08); a.tom(t, 100 + (s - 12) * 25); }
      return;
    }
    const b = bar - 2; if (s === 0 && [0, 4, 8, 10].includes(b)) a.crash(t, .28);
    if (b < 4) { funk(a, b, s, t, d, { fill: b === 3, bell: b > 1 }); vamp(a, b, s, t, d); } else if (b < 8) { funk(a, b, s, t, d, { clap: 1, fill: b === 7 }); chorus(a, b - 4, s, t, d, false); } else if (b < 10) {
      // Breakdown: drums, claps, ghosts and that laugh.
      if (s % 4 === 0) a.kick(t, .95); if (s % 8 === 4) { a.clap(t, .5); a.snare(t, .4); } if ([3, 6, 11, 14].includes(s)) a.tom(t, [110, 140, 95, 170][[3, 6, 11, 14].indexOf(s)], .5); a.hat(t, s % 2 ? .04 : .1);
      if (s === 0) a.voice(hz(n(b === 8 ? 'E4' : 'F4')), t, d * 7, 'u', .12, 1); if (s === 8) a.voice(hz(n(b === 8 ? 'G4' : 'D#4')), t, d * 7, 'o', .12, 1); if (b === 8 && s === 2) a.laugh(t); if (b === 9 && s === 0) a.riser(t, d * 16, .2); if (s % 16 === 0) a.bass(n(b === 8 ? 'E1' : 'B0'), t, d * 3, .5, .6);
    } else if (b < 14) { funk(a, b, s, t, d, { clap: 1, four: 1, bell: 1, fill: b === 13 }); chorus(a, b - 10, s, t, d, true); } else {
      // Finale: stop-time stabs, then the drop
      const H = { 0: ['E4', 'G4', 'B4'], 4: ['F4', 'A4', 'C5'], 8: ['Bb4', 'D5', 'F5'] }; if (H[s]) { a.brass(H[s].map(n), t, d * 2, .2); a.kick(t); a.snare(t, .6); a.bass(n(H[s][0]) - 36, t, d * 2, .6); }
      if (s === 0) a.riser(t, d * 12, .22); if (s === 12) { a.brass(['E3', 'B3', 'E4', 'G4', 'D5', 'F#5'].map(n), t, d * 9, .17, 1); a.kick(t, 1); a.crash(t, .5); a.bass(n('E1'), t, 1.4, .7, 1.2); }
    }
  } },
  party: { bpm: SONG_BPM, bars: 16, loop: true, fn(a, bar, s, t, d) {
    if (s === 0 && bar % 4 === 0) a.crash(t, .18); funk(a, bar, s, t, d, { clap: bar >= 4, bell: 1, fill: bar % 8 === 7 }); const q = Math.floor(bar / 4); if (q % 2 === 0) vamp(a, bar, s, t, d); else chorus(a, bar % 4, s, t, d, q === 3);
  } },
};
