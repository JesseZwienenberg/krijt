import type { SignKind } from '../contracts';
import type { Way } from './space';

/**
 * All sound is made here, from noise and sines. Three buses: the world (muffled while time stands still),
 * the music, and the chalk, which is always clear. `from` places what is made inside it in the room.
 */
const NOTES = { lydian: [0, 2, 4, 7, 9, 11, 14], root: 146.83 };
const hz = (semi: number): number => NOTES.root * 2 ** (semi / 12);

export class Sound {
  private ctx: AudioContext | null = null;
  private out!: GainNode; private world!: GainNode; private lid!: BiquadFilterNode; private music!: GainNode; private chalk!: GainNode; private room!: ConvolverNode;
  private noise!: AudioBuffer; private grain!: AudioBuffer;
  private scratch: { gain: GainNode; band: BiquadFilterNode; high: BiquadFilterNode; src: AudioBufferSourceNode[] } | null = null;
  private drag: { gain: GainNode; band: BiquadFilterNode } | null = null; private tape: { gain: GainNode; src: AudioBufferSourceNode } | null = null;
  private nextNote = 0; private bar = 0; private key = 0; private size = 110; private quiet = false; private lastBuzz = 0;
  /** Where world sounds go right now, and how big their source seems. */
  private spot: AudioNode | null = null; private pitch = 1; private echo = false;
  private rush: { gain: GainNode; band: BiquadFilterNode; pan: StereoPannerNode; hum: OscillatorNode; hum2: OscillatorNode } | null = null;
  private ropes: { gain: GainNode; src: AudioBufferSourceNode } | null = null; private holes: { gain: GainNode; band: BiquadFilterNode; pan: StereoPannerNode }[] = []; private air: GainNode | null = null;
  volume = 1; musicVolume = 1; painted = false; haptics = true;

  /** Browsers allow sound only after a touch. */
  unlock(own?: AudioContext): void {
    if (this.ctx) { if (this.ctx.state !== 'running') void this.ctx.resume(); return; }
    const A = globalThis.AudioContext; if (!A && !own) return;
    const c = (this.ctx = own ?? new A({ latencyHint: 'interactive' }));
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; comp.connect(c.destination);
    this.out = c.createGain(); this.out.connect(comp);
    this.lid = c.createBiquadFilter(); this.lid.type = 'lowpass'; this.lid.frequency.value = 16000; this.lid.connect(this.out);
    this.world = c.createGain(); this.world.connect(this.lid);
    this.music = c.createGain(); this.music.gain.value = 0.5; this.music.connect(this.lid);
    this.chalk = c.createGain(); this.chalk.connect(this.out);
    const make = (sec: number, f: (i: number, n: number) => number): AudioBuffer => { const n = Math.floor(sec * c.sampleRate), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = f(i, n); return b; };
    this.noise = make(2, () => Math.random() * 2 - 1);
    // Chalk sticks and slips: bursts of noise with little silences between them.
    let hold = 0, amp = 0; this.grain = make(1.7, () => { if (--hold < 0) { hold = 20 + Math.random() ** 2 * 420; amp = Math.random() ** 1.6; } return (Math.random() * 2 - 1) * amp; });
    this.room = c.createConvolver(); this.room.buffer = this.walls();
    const wet = c.createGain(); wet.gain.value = 0.42; this.room.connect(wet); wet.connect(this.lid); this.music.connect(this.room);
    // Room tone: air behind tall windows.
    const air = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); air.buffer = this.noise; air.loop = true; f.type = 'lowpass'; f.frequency.value = 210; g.gain.value = 0.028; air.connect(f).connect(g).connect(this.world); air.start(); this.air = g;
    this.levels();
  }
  sleep(on: boolean): void { if (this.ctx) void (on ? this.ctx.suspend() : this.ctx.resume()); }
  levels(): void {
    if (!this.ctx) return; const t = this.ctx.currentTime, slow = this.quiet ? 0.9 : 0.05;
    this.out.gain.setTargetAtTime(this.volume * 0.9, t, 0.05); this.music.gain.setTargetAtTime(this.quiet ? 0 : 0.5 * this.musicVolume, t, slow); this.air?.gain.setTargetAtTime(this.quiet ? 0 : 0.028, t, slow);
  }
  /** Short vibrations. A weak one never cuts off a strong one. */
  buzz(ms: number | number[]): void {
    if (!this.haptics || this.echo) return;
    const long = Array.isArray(ms) ? ms.reduce((a, b) => a + b, 0) : ms, now = performance.now();
    if (now < this.lastBuzz && long < 40) return;
    this.lastBuzz = now + long; navigator.vibrate?.(ms);
  }

  /** The echo of the walls: a bigger room answers longer. */
  private walls(): AudioBuffer {
    const c = this.ctx!, sec = Math.max(0.8, Math.min(3.2, 0.55 + 0.21 * Math.cbrt(this.size))), ir = c.createBuffer(2, Math.floor(c.sampleRate * sec), c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < d.length; i++) { const t = i / d.length; lp += (Math.random() * 2 - 1 - lp) * (0.5 - 0.42 * t); d[i] = lp * (1 - t) ** 3.2; } }
    return ir;
  }
  /** A new room: its size in cubic metres, and its own key for the piano. */
  enter(room: 0 | 1 | 2 | 3, size: number): void {
    this.key = [-5, 0, 3, -2][room]!; this.quiet = false; this.outside(false); this.rushing(0); this.rope(0); this.breathe([]);
    const other = Math.abs(size / this.size - 1) > 0.15; this.size = size;
    if (this.ctx) { if (other) this.room.buffer = this.walls(); this.levels(); }
  }
  /** Runs `make` once for every way its sounds reach the ear. Only the first way vibrates. */
  from(ways: readonly Way[], make: () => void): void {
    const c = this.ctx; if (!c) return;
    ways.forEach((w, i) => {
      const g = c.createGain(), f = c.createBiquadFilter(), p = c.createStereoPanner(); g.gain.value = w.gain; f.type = 'lowpass'; f.frequency.value = w.air; p.pan.value = w.pan;
      g.connect(f).connect(p).connect(this.world); p.connect(this.room);
      this.spot = g; this.pitch = w.pitch; this.echo = i > 0;
      try { make(); } finally { this.spot = null; this.pitch = 1; this.echo = false; }
    });
  }

  private send(g: AudioNode, bus: AudioNode, wet: boolean): void {
    if (bus === this.world && this.spot) { g.connect(this.spot); return; }
    g.connect(bus); if (wet) g.connect(this.room);
  }
  private hit(freq: number, q: number, dur: number, vol: number, type: BiquadFilterType = 'bandpass', bus: AudioNode = this.world, when = 0): void {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime + when, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; f.type = type; f.frequency.value = freq * (bus === this.world ? this.pitch : 1); f.Q.value = q;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g); this.send(g, bus, bus === this.world); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  private tone(from: number, to: number, dur: number, vol: number, type: OscillatorType = 'sine', when = 0, bus: AudioNode = this.world): void {
    const c = this.ctx; if (!c) return;
    if (bus === this.world) { from *= this.pitch; to *= this.pitch; }
    const t = c.currentTime + when, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(from, t); if (to !== from) o.frequency.exponentialRampToValueAtTime(to, t + dur * 0.6);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); this.send(g, bus, bus !== this.music); o.start(t); o.stop(t + dur + 0.05);
  }
  /** A piano with paper and screws between its strings. */
  private piano(semi: number, vol: number, when = 0): void {
    const f = hz(semi + this.key), bend = 1 + (Math.random() - 0.5) * 0.004;
    for (const [r, a, d] of [[1, 1, 2.8], [2.003, 0.42, 1.9], [3.01, 0.2, 1.1], [4.13, 0.16, 0.7], [6.77, 0.09, 0.35]] as const) this.tone(f * r * bend, f * r * bend, d, vol * a * 0.16, 'sine', when, this.music);
    this.hit(f * 5, 3, 0.05, vol * 0.05, 'bandpass', this.music ?? this.world, when);
  }

  // ------------------------------------------------------------ chalk
  chalkDown(): void {
    const c = this.ctx; if (!c) return;
    this.hit(2600, 2.5, 0.035, 0.34, 'bandpass', this.chalk); this.hit(420, 2, 0.05, 0.16, 'bandpass', this.chalk);
    if (this.scratch) return;
    const gain = c.createGain(), band = c.createBiquadFilter(), high = c.createBiquadFilter(), src = [this.grain, this.noise].map((b, i) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; const g = c.createGain(); g.gain.value = i ? 0.22 : 1; s.connect(g).connect(band); s.start(0, Math.random()); return s; });
    gain.gain.value = 0; band.type = 'bandpass'; band.Q.value = 0.9; band.frequency.value = 2000; high.type = 'highpass'; high.frequency.value = 500; band.connect(high).connect(gain).connect(this.chalk);
    this.scratch = { gain, band, high, src };
    this.buzz(8);
  }
  /** Speed in screen heights per second. */
  chalkMove(speed: number): void {
    const s = this.scratch, c = this.ctx; if (!s || !c) return;
    const v = Math.min(1, speed / 2.6), t = c.currentTime;
    s.gain.gain.setTargetAtTime(v < 0.01 ? 0 : 0.10 + 0.42 * Math.sqrt(v), t, 0.018); s.band.frequency.setTargetAtTime(1500 + 3300 * v + Math.random() * 350, t, 0.03);
    for (const n of s.src) n.playbackRate.setTargetAtTime(0.6 + 0.9 * v, t, 0.03);
  }
  chalkUp(): void {
    const s = this.scratch, c = this.ctx; if (!s || !c) return;
    s.gain.gain.setTargetAtTime(0, c.currentTime, 0.02); for (const n of s.src) n.stop(c.currentTime + 0.2); this.scratch = null;
    this.hit(5200, 0.7, 0.16, 0.035, 'highpass', this.chalk);
  }
  erase(): void { for (let i = 0; i < 3; i++) this.hit(620 + i * 130, 0.8, 0.2, 0.2, 'lowpass', this.chalk, i * 0.09); this.buzz(12); }

  // ------------------------------------------------------------ the voices of the laws
  /** Signs that are already there join in, so that a combination is a chord. */
  law(kind: SignKind, others: SignKind[]): void {
    this.voice(kind, 1, 0); [...new Set(others)].filter(k => k !== kind).forEach((k, i) => this.voice(k, 0.55, 0.22 + i * 0.16));
    this.buzz([18, 30, 26]);
  }
  /** Half an = is one of its two notes, hanging in the air until the other one comes. */
  half(): void { this.tone(hz(-1), hz(-1), 2.4, 0.15, 'triangle', 0, this.chalk); this.tone(hz(-1) * 1.006, hz(-1) * 1.006, 2.4, 0.08, 'triangle', 0, this.chalk); this.buzz(16); }
  private voice(k: SignKind, vol: number, when: number): void {
    if (k === 'minus') { this.tone(hz(-12), hz(-5), 1.7, 0.34 * vol, 'triangle', when, this.chalk); this.tone(hz(-24), hz(-17), 1.5, 0.3 * vol, 'sine', when, this.chalk); }
    else if (k === 'equals') { this.tone(hz(-1), hz(2), 1.8, 0.17 * vol, 'triangle', when, this.chalk); this.tone(hz(6), hz(2), 1.8, 0.17 * vol, 'triangle', when, this.chalk); }
    else { this.tone(hz(4), hz(4), 1.5, 0.15 * vol, 'triangle', when, this.chalk); this.tone(hz(16), hz(16), 1.6, 0.12 * vol, 'triangle', when + 0.12, this.chalk); }
  }
  refused(): void { this.tone(hz(-13), hz(-15), 0.35, 0.16, 'triangle', 0, this.chalk); this.hit(900, 1, 0.12, 0.1, 'lowpass', this.chalk); this.buzz(30); }

  // ------------------------------------------------------------ the world
  step(scale: number, hard = true): void { const v = 0.1 * Math.min(2, scale); this.hit(hard ? 190 / scale : 120, 1.4, 0.09, v * 1.5); this.hit(1700 / scale, 1.2, 0.03, v * 0.35); if (Math.random() < 0.12) this.tone(310 + Math.random() * 90, 240, 0.12, 0.012, 'sawtooth'); }
  thud(speed: number, mass: number): void {
    const v = Math.min(1, (speed / 9) * Math.min(1.2, 0.35 + mass / 9)), low = 95 / Math.max(0.6, Math.cbrt(mass));
    this.tone(low * 1.7, low * 0.6, 0.5, 0.85 * v, 'sine'); this.hit(240, 0.8, 0.22, 0.9 * v, 'lowpass'); this.hit(1100, 1.2, 0.08, 0.28 * v); for (let i = 0; i < 5 * v; i++) this.hit(2400 + Math.random() * 2500, 3, 0.04, 0.03, 'bandpass', this.world, 0.1 + Math.random() * 0.5);
    if (v > 0.25) this.buzz(Math.round(20 + 50 * v));
  }
  button(on: boolean): void { this.hit(on ? 700 : 520, 5, 0.06, 0.4); this.tone(on ? 196 : 165, on ? 196 : 165, 0.7, 0.1, 'triangle'); if (on) for (let i = 0; i < 4; i++) this.hit(1900 + i * 160, 9, 0.03, 0.12, 'bandpass', this.world, 0.16 + i * 0.07); }
  door(open: boolean): void { this.tone(open ? 170 : 210, open ? 260 : 120, 0.9, 0.03, 'sawtooth', 0.05); this.hit(340, 3, 0.1, 0.3); if (!open) this.hit(160, 1, 0.2, 0.5, 'lowpass', this.world, 0.55); }
  pick(up: boolean): void { this.hit(up ? 520 : 260, 1.6, 0.1, 0.3); }
  /** A sign put down in a new place. */
  tock(): void { this.hit(2400, 2.5, 0.04, 0.45, 'bandpass', this.chalk); this.buzz(8); }
  /** Something heavy being pushed: it moves, or it only groans. */
  scrape(level: number, moves: boolean): void {
    const c = this.ctx; if (!c) return;
    if (!this.drag) { if (level <= 0) return; const s = c.createBufferSource(), band = c.createBiquadFilter(), gain = c.createGain(); s.buffer = this.grain; s.loop = true; s.playbackRate.value = 0.33; band.type = 'bandpass'; band.Q.value = 1.6; gain.gain.value = 0; s.connect(band).connect(gain).connect(this.world); gain.connect(this.room); s.start(); this.drag = { gain, band }; }
    this.drag.gain.gain.setTargetAtTime(level * (moves ? 0.42 : 0.2), c.currentTime, 0.05); this.drag.band.frequency.setTargetAtTime(moves ? 420 : 170, c.currentTime, 0.05);
  }
  /** Through a doorway: a breath of paper, and an octave up or down when it changes your size. */
  pass(scale: number, flipped: boolean, you: boolean): void {
    const v = you ? 1 : 0.6; this.hit(900 / scale, 0.7, 0.3, 0.34 * v); this.hit(2600 / scale, 0.9, 0.16, 0.16 * v, 'bandpass', this.world, 0.05);
    this.tone(hz(-10), hz(-10) / scale, 0.7, 0.13 * v); if (flipped) this.turn(v);
    if (you) this.buzz(scale === 1 ? [12, 24, 12] : [12, 24, 34]);
  }
  /** Up and down change places. */
  turn(v = 1): void { this.tone(hz(-22), hz(-10), 0.9, 0.2 * v, 'triangle'); this.hit(300, 0.8, 0.5, 0.14 * v); }
  crash(speed: number): void {
    const v = Math.min(1, speed / 18); this.tone(120, 38, 0.8, 0.9 * v); this.hit(420, 0.6, 0.45, 0.9 * v, 'lowpass'); this.hit(2100, 0.7, 0.25, 0.5 * v);
    for (let i = 0; i < 14; i++) this.hit(700 + Math.random() * 1900, 6, 0.06, 0.24 * v * (1 - i / 18), 'bandpass', this.world, 0.06 + Math.random() * 0.9);
    this.buzz([60, 40, 30, 50, 15]);
  }
  /** The locked plank of the seesaw, or a pan that has come to rest. */
  settle(): void { this.hit(320, 4, 0.12, 0.4); this.hit(150, 1, 0.2, 0.4, 'lowpass', this.world, 0.09); this.tone(98, 98, 0.8, 0.1, 'triangle'); this.buzz(25); }
  purr(): void { for (let i = 0; i < 26; i++) this.hit(i < 13 ? 210 : 260, 1.6, 0.045, 1.1 * Math.sin(((i % 13) + 1) / 14 * Math.PI) + 0.02, 'bandpass', this.world, i * 0.043 + (i < 13 ? 0 : 0.14)); this.buzz([8, 30, 8, 30, 8, 30, 8]); }

  /** Air along something that falls, call every frame: the faster it goes, the higher it sings. Speeds in m/s, up to 30. */
  rushing(speed: number, way: Way = { gain: 1, pan: 0, pitch: 1, air: 18000 }): void {
    const c = this.ctx; if (!c) return; const t = c.currentTime, v = Math.max(0, Math.min(1, (speed - 2.5) / 27.5));
    if (!this.rush) {
      if (v <= 0) return;
      const src = c.createBufferSource(), band = c.createBiquadFilter(), gain = c.createGain(), p = c.createStereoPanner(), hum = c.createOscillator(), hum2 = c.createOscillator(), low = c.createGain();
      src.buffer = this.noise; src.loop = true; band.type = 'bandpass'; band.Q.value = 1.5; gain.gain.value = 0; low.gain.value = 0.1; hum.type = 'triangle'; hum.frequency.value = 90; hum2.frequency.value = 135;
      src.connect(band).connect(gain); hum.connect(low); hum2.connect(low); low.connect(gain); gain.connect(p).connect(this.world); p.connect(this.room); src.start(); hum.start(); hum2.start(); this.rush = { gain, band, pan: p, hum, hum2 };
    }
    const r = this.rush, f = 180 * 2 ** (3.3 * v) * way.pitch;
    r.gain.gain.setTargetAtTime(0.75 * v ** 1.3 * way.gain, t, v > 0 ? 0.05 : 0.09); if (v <= 0) return;
    r.band.frequency.setTargetAtTime(f, t, 0.05); r.pan.pan.setTargetAtTime(way.pan, t, 0.05); r.hum.frequency.setTargetAtTime(f / 2, t, 0.05); r.hum2.frequency.setTargetAtTime(f * 0.752, t, 0.05);
  }
  /** Ropes and rails while a pan or platform moves, in m/s. */
  rope(speed: number): void {
    const c = this.ctx; if (!c) return; const v = Math.min(1, Math.abs(speed) / 1.2);
    if (!this.ropes) { if (v < 0.03) return; const src = c.createBufferSource(), f = c.createBiquadFilter(), gain = c.createGain(); src.buffer = this.grain; src.loop = true; f.type = 'bandpass'; f.frequency.value = 640; f.Q.value = 5; gain.gain.value = 0; src.connect(f).connect(gain).connect(this.world); gain.connect(this.room); src.start(); this.ropes = { gain, src }; }
    this.ropes.gain.gain.setTargetAtTime(v < 0.03 ? 0 : 0.1 + 0.25 * v, c.currentTime, 0.08); this.ropes.src.playbackRate.setTargetAtTime(0.12 + 0.3 * v, c.currentTime, 0.08);
  }
  /** The air of the other side, at each open mouth, like a shell at your ear. */
  breathe(mouths: readonly Way[]): void {
    const c = this.ctx; if (!c) return;
    for (let i = this.holes.length; i < Math.min(4, mouths.length); i++) { const src = c.createBufferSource(), band = c.createBiquadFilter(), gain = c.createGain(), p = c.createStereoPanner(); src.buffer = this.noise; src.loop = true; src.playbackRate.value = 0.8 + i * 0.07; band.type = 'bandpass'; band.Q.value = 3.5; gain.gain.value = 0; src.connect(band).connect(gain).connect(p).connect(this.world); src.start(0, i * 0.4); this.holes.push({ gain, band, pan: p }); }
    this.holes.forEach((h, i) => { const m = mouths[i]; h.gain.gain.setTargetAtTime(m ? 0.15 * m.gain : 0, c.currentTime, 0.12); if (m) { h.band.frequency.setTargetAtTime(360 / m.pitch, c.currentTime, 0.1); h.pan.pan.setTargetAtTime(m.pan, c.currentTime, 0.1); } });
  }

  freeze(on: boolean): void {
    const c = this.ctx; if (!c) return;
    this.lid.frequency.cancelScheduledValues(c.currentTime); this.lid.frequency.setTargetAtTime(on ? 340 : 16000, c.currentTime, on ? 0.06 : 0.16);
    this.tone(on ? 440 : 220, on ? 220 : 440, 0.35, 0.05, 'sine', 0, this.chalk);
  }
  rewind(on: boolean): void {
    const c = this.ctx; if (!c) return;
    if (on && !this.tape) { const src = c.createBufferSource(), f = c.createBiquadFilter(), gain = c.createGain(), lfo = c.createOscillator(), depth = c.createGain(); src.buffer = this.grain; src.loop = true; src.playbackRate.value = 1.5; f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 2.4; lfo.frequency.value = 7; depth.gain.value = 420; lfo.connect(depth).connect(f.frequency); lfo.start(); gain.gain.value = 0; gain.gain.setTargetAtTime(0.2, c.currentTime, 0.05); src.connect(f).connect(gain).connect(this.chalk); src.start(); this.tape = { gain, src }; }
    else if (!on && this.tape) { this.tape.gain.gain.setTargetAtTime(0, c.currentTime, 0.05); this.tape.src.stop(c.currentTime + 0.4); this.tape = null; }
  }
  /** An invisible hand writes on a board. */
  scribble(seconds: number): void {
    for (let t = 0; t < seconds;) { const long = Math.random() < 0.3, d = long ? 0.13 + Math.random() * 0.1 : 0.05 + Math.random() * 0.05; this.hit(2600, 2.5, 0.03, 0.16, 'bandpass', this.chalk, t); this.hit(2100 + Math.random() * 1700, 0.9, d, 0.13, 'bandpass', this.chalk, t + 0.01); t += d + 0.03 + (Math.random() < 0.16 ? 0.24 : Math.random() * 0.06); }
  }

  // ------------------------------------------------------------ the finale, in the order it happens
  /** Mr. Kwast's sign is wiped off, and every law lets go at once. */
  undone(): void {
    this.erase(); (['minus', 'equals', 'double'] as const).forEach((k, i) => this.voice(k, 0.6, 0.35 + i * 0.1));
    for (const [n, v] of [[-5, 0.3], [2, 0.2], [9, 0.14]] as const) this.tone(hz(n), hz(n - 26), 4.2, v, 'triangle', 1, this.chalk);
    this.buzz([20, 60, 40, 60, 80]);
  }
  /**
   * All through the school things come down, one by one, from far away to right here.
   * Returns when each of them lands, in seconds from now and how near it is (0 to 1), so that dust can fall in time.
   */
  comingDown(seconds = 9): { at: number; near: number }[] {
    const c = this.ctx, out: { at: number; near: number }[] = []; let t = 0.6;
    while (t < seconds) { const near = t / seconds; out.push({ at: t, near }); t += 0.25 + Math.random() * (1.15 - 0.5 * near); }
    if (c) for (const { at, near } of out) {
      const f = c.createBiquadFilter(), p = c.createStereoPanner(), g = c.createGain(), mass = 0.6 + Math.random() * 5, low = 100 / Math.cbrt(mass); f.type = 'lowpass'; f.frequency.value = 160 + 2600 * near ** 2; p.pan.value = (Math.random() - 0.5) * 1.5 * (1 - near * 0.5); g.gain.value = 0.25 + 0.6 * near;
      g.connect(f).connect(p).connect(this.world); p.connect(this.room); this.spot = g;
      this.tone(low * 1.7, low * 0.6, 0.6, 0.8, 'sine', at); this.hit(300, 0.8, 0.25, 0.9, 'lowpass', this.world, at);
      for (let i = 0; i < 4; i++) this.hit(900 + Math.random() * 2600, 4, 0.05, 0.16, 'bandpass', this.world, at + 0.08 + Math.random() * 0.5);
      if (Math.random() < 0.3) this.tone(500 + Math.random() * 700, 480, 1.1, 0.06, 'triangle', at + 0.03);
      this.spot = null;
      setTimeout(() => this.buzz(Math.round(10 + 35 * near)), at * 1000);
    }
    return out;
  }
  /** No room tone and no music: only what you do yourself. */
  silence(on: boolean): void { this.quiet = on; if (on) this.painted = false; this.levels(); }
  private open: { gain: GainNode; birds: ReturnType<typeof setInterval> } | null = null;
  /** The door opens on a real morning. */
  outside(on: boolean): void {
    const c = this.ctx; if (!c || on === !!this.open) return;
    if (!on) { const o = this.open!; clearInterval(o.birds); o.gain.gain.setTargetAtTime(0, c.currentTime, 0.4); this.open = null; return; }
    this.quiet = false; this.painted = true; this.levels();
    const gain = c.createGain(), src = c.createBufferSource(), f = c.createBiquadFilter(), lfo = c.createOscillator(), depth = c.createGain(); gain.gain.value = 0; gain.gain.setTargetAtTime(0.11, c.currentTime, 1.2);
    src.buffer = this.noise; src.loop = true; f.type = 'lowpass'; f.frequency.value = 700; lfo.frequency.value = 0.13; depth.gain.value = 330; lfo.connect(depth).connect(f.frequency); src.connect(f).connect(gain).connect(this.world); src.start(); lfo.start();
    const sing = (): void => { const n = 2 + Math.floor(Math.random() * 4), b = 2300 + Math.random() * 1500, v = 0.012 + Math.random() * 0.022; for (let i = 0; i < n; i++) this.tone(b * (1 + Math.random() * 0.25), b * (0.8 + Math.random() * 0.5), 0.09 + Math.random() * 0.08, v, 'sine', i * 0.13); };
    this.open = { gain, birds: setInterval(() => { if (c.state === 'running' && Math.random() < 0.6) sing(); }, 900) }; setTimeout(sing, 700);
    [-17, -5, 2, 7, 9, 14, 16, 21, 26].forEach((n, i) => this.piano(n, 1 - i * 0.05, 0.1 + i * 0.26)); for (const n of [-17, -5, 2, 9]) this.tone(hz(n + this.key), hz(n + this.key), 9, 0.05, 'triangle', 0.2, this.music); this.nextNote = c.currentTime + 8; this.buzz([15, 80, 25, 80, 40]);
  }

  paper(): void { for (let i = 0; i < 4; i++) this.hit(2600 - i * 380, 0.7, 0.22, 0.13, 'bandpass', this.chalk, i * 0.07); }
  /** The signs that were used speak once more, softly, and then their chord comes home. The harmony stays. */
  solved(used: SignKind[] = []): void {
    this.painted = true; const kinds = [...new Set(used)];
    kinds.forEach((k, i) => this.voice(k, 0.5, 0.05 + i * 0.12));
    [-12, -5, 2, 4, 9, 11, 14, 21].forEach((n, i) => this.piano(n, 0.95 - i * 0.05, 0.5 + i * 0.21)); for (const n of [-12, 2, 9]) this.tone(hz(n + this.key), hz(n + this.key), 6.5, 0.045, 'triangle', 0.6, this.music);
    this.nextNote = (this.ctx?.currentTime ?? 0) + 7.5; this.buzz([20, 60, 20, 60, 40]);
  }

  /** Sparse piano: single notes in an unsolved room, harmony in a painted one. Call once per frame. */
  tick(still: boolean): void {
    const c = this.ctx; if (!c || c.state !== 'running' || c.currentTime < this.nextNote) return;
    if (this.nextNote === 0) { this.nextNote = c.currentTime + 2.5; return; }
    const pick = (): number => NOTES.lydian[Math.floor(Math.random() * NOTES.lydian.length)]!;
    if (still || this.quiet) { this.nextNote = c.currentTime + 1.5; return; }
    if (!this.painted) { this.piano(pick() + (Math.random() < 0.3 ? -12 : 0), 0.3 + Math.random() * 0.25); this.nextNote = c.currentTime + 4 + Math.random() * 6; return; }
    const chord = [[-12, 2, 4, 9], [-10, 4, 7, 11], [-5, 2, 7, 11], [-15, 1, 4, 9]][this.bar++ % 4]!;
    chord.forEach((n, i) => this.piano(n, 0.42, i * (0.28 + Math.random() * 0.06))); if (Math.random() < 0.7) this.piano(pick() + 12, 0.24, 1.9);
    this.nextNote = c.currentTime + 4.2 + Math.random() * 0.8;
  }
}
