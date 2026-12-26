import * as THREE from 'three';
import { TICK, type Command, type Intent, type SignKind, type SimEvent, type Target, type V3, type WorldState } from '../contracts';
import { LEVELS, levelById, PLACES, roomsDone, route, START } from '../content';
import { LINES, type LineKey } from '../content/lines';
import { ENDING, NOTES, PROOF, type NoteKey } from '../content/story';
import { Teacher } from '../content/teacher';
import { Back } from '../input/back';
import { Awake, fillScreen, Install, storedOffline } from '../input/device';
import { pairUp, recognize, secondHalf, type Reading } from '../input/recognize';
import { Touch } from '../input/touch';
import { neat, tidy, type InkPoint } from '../render/handwriting';
import { View, type Eye } from '../render/view';
import { Coach, type Coaching } from '../ui/coach';
import { GUIDE } from '../content/guide';
import { Guide, type Now, type Tip } from './guide';
import { bodyBox, bodyMass, bodyScale, chalkUsed, clone, compile, contextAction, doorways, gate, lawless, pageSize, pick, predict, start, targetFrame, Timeline, whyNot, type World } from '../sim';
import { Ears } from '../audio/ears';
import { Sound } from '../audio/sound';
import { ending } from '../ui/ending';
import { Hud } from '../ui/hud';
import { Head, pageEye } from './eye';
import { Finale } from './finale';
import { rooms } from './progress';
import { fits, fresh, load, store, wipe, type Save } from './save';

const PAGE_TALL = 1.35, WAIT = 0.55, AUTOSAVE = 5;
/** Seconds to stand still outside before the end is written. */
const OUTSIDE = 4;

interface Page { target: Target; frame: ReturnType<typeof targetFrame>; half: [number, number]; strokes: InkPoint[][]; raw: InkPoint[][]; now: InkPoint[] | null; since: number; reading: Reading | null; thawAfter: boolean; crumble: number }

export class Game {
  readonly view: View; readonly sound = new Sound(); readonly hud: Hud; readonly touch: Touch;
  private ears = new Ears(this.sound); private awake = new Awake(); private install = new Install(); private back = new Back(() => this.goBack()); private unsaved = 0;
  save: Save; time!: Timeline; private world!: World; private prev!: WorldState;
  private head = new Head(); private acc = 0; private clock = 0; private last = 0; private queue: Command[] = []; private eye!: Eye;
  private running = false; private painted = false; private page: Page | null = null; private lean = 0; private leanEye: Eye | null = null;
  /** Going back halts just before one of your signs would change, so that you do not lose more than you meant to. */
  private notch = 0; private rewinding = 0; private rewound = 0; private moving: { sign: number; which: 0 | 1; from: [number, number]; far: boolean; du: number; dv: number } | null = null;
  private guide!: Guide; private coach: Coach; private tip: Tip | null = null; private quiet = 0;
  private teacher = new Teacher(); private finale: Finale; private fresh = true; private hand = { at: 0, now: 0, long: 0 };
  private future = ''; private pushed = 0; private pushing: { id: string; moved: boolean } | null = null; private hint = 0; private leaving = -1;
  private lastDrag: { x: number; y: number; t: number } | null = null; private slow = 16; private frames = 0; private maxRatio = Math.min(devicePixelRatio || 1, 2); private ratio = this.maxRatio;
  readonly q = new URLSearchParams(location.search); private debug = this.q.has('debug'); private paused = false;

  constructor(canvas: HTMLCanvasElement, ui: HTMLElement) {
    this.view = new View(canvas); this.save = load(START); this.finale = new Finale(this.view, this.sound, (f, at) => this.quake(f, at));
    this.guide = new Guide(this.save.learned, () => { if (!this.wiped) store(this.save); }); this.coach = new Coach(ui);
    this.hud = new Hud(ui, {
      rewind: on => this.rewind(on), freeze: () => this.toggleFreeze(), context: () => this.queue.push({ t: 'context' }), sign: k => this.button(k), back: () => this.closePage(),
      hint: () => this.ask(), pause: open => { this.paused = open; if (open) this.menu(); else { this.persist(); this.back.arm(); } }, cancelHalf: () => { const g = this.half; if (g) this.queue.push({ t: 'erase', sign: g.id }); },
      change: () => this.applySettings(), reset: () => { this.wiped = true; wipe(); this.save = fresh(START); this.running = false; location.reload(); },
    });
    this.touch = new Touch(canvas, { tap: (x, y) => this.tap(x, y), grab: (x, y) => this.grab(x, y), drag: (x, y, p) => this.drag(x, y, p), release: (x, y) => this.release(x, y), sticks: () => !this.running || this.page || this.rewinding || this.leaving >= 0 ? null : this.hud.sticks(), stick: (w, dx, dy) => this.hud.stick(w, dx, dy), wake: () => this.wake() });
    if (this.debug && this.q.get('r')) this.ratio = this.maxRatio = +this.q.get('r')!;
    const want = this.debug ? levelById(this.q.get('level') ?? '') : undefined;
    if (want && want.id !== this.save.level) { this.save.level = want.id; this.save.state = null; }
    const at = levelById(this.save.level) ?? levelById(START)!; this.open(at.id, fits(at, this.save.state) ? this.save.state : null);
    this.applySettings(); this.resize();
    addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => { if (document.hidden) { this.persist(); this.touch.reset(); this.sound.sleep(true); } else { this.last = 0; if (this.running) this.sound.sleep(false); } });
    addEventListener('pagehide', () => this.persist());
    addEventListener('keydown', e => this.key(e, true)); addEventListener('keyup', e => this.key(e, false));
    this.hud.mode('none');
    this.hud.title(!!this.save.state || Object.keys(this.save.solved).length > 0, () => { this.sound.unlock(); this.sound.paper(); this.running = true; this.hud.mode('play'); this.back.arm(); this.awake.on(); if (!this.debug) void fillScreen(); void navigator.storage?.persist?.(); });
    if (this.debug) this.debugBar();
    requestAnimationFrame(t => this.frame(t));
  }

  get state(): WorldState { return this.time.state; }
  private get frozen(): boolean { return this.state.frozen; }
  /** An = that still waits for its other side. */
  private solved = (id: string): boolean => id in this.save.solved;
  private get half(): WorldState['signs'][number] | undefined { return this.state.signs.find(g => g.kind === 'equals' && !g.b && g.by === 'player'); }

  // ------------------------------------------------------------ menu
  private menu(): void {
    this.touch.reset(); this.sound.scrape(0, false); this.persist();
    this.hud.openMenu({ title: this.world.level.title, settings: this.save.settings, rooms: rooms(LEVELS, this.save), offline: storedOffline(), install: this.install.ready ? () => void this.install.ask() : null, restart: () => this.visit(this.world.level.id), hint: (this.world.level.room || this.world.level.id === 'finale') && this.state.solvedAt === null ? () => this.ask() : null, go: id => this.visit(id) });
  }
  private visit(id: string): void { this.open(id); this.persist(); this.enter(); }
  /** The back button of the phone. */
  private goBack(): boolean {
    if (!this.running) return false;
    if (this.page) { this.closePage(); return true; }
    if (this.hud.menuOpen > 1) return this.hud.back();
    // From the menu, back really leaves.
    if (this.hud.menuOpen === 1) return false;
    if (this.leaving < 0 && this.state.exited === null) { this.paused = true; this.menu(); }
    return true;
  }

  // ------------------------------------------------------------ rooms
  open(id: string, from: WorldState | null = null): void {
    const level = levelById(id)!; this.world = compile(level);
    this.page = null; this.lean = 0; this.leaving = -1; this.rewinding = 0; this.moving = null; this.hint = 0; this.queue = []; this.future = ''; this.view.writing(null); this.view.future.set([]);
    this.view.ink.clear(); for (const h of this.save.ink) this.view.ink.set(h.id, h);
    if (!from) { this.save.ink = []; this.view.ink.clear(); }
    this.time = new Timeline(this.world, from ?? start(this.world, Object.keys(this.save.solved))); this.prev = clone(this.state); this.head.reset(this.state.player.grav); this.teacher.enter(); this.guide.enter(); this.quiet = 0; this.fresh = !from;
    this.painted = this.solved(id) || (level.room === 0 && roomsDone(this.solved) === 3); this.sound.painted = this.painted || this.state.solvedAt !== null;
    this.save.level = id; this.unsaved = 0; { const { min, max } = level.bounds; this.sound.enter(level.room, (max[0] - min[0]) * (max[1] - min[1]) * (max[2] - min[2])); } this.view.load(this.world); this.view.page = 1;
    this.hud.setSigns(level.signs); this.showChalk(); this.finale.enter(this.world, this.state); this.board();
  }
  private get chalk(): number { return lawless(this.world, this.state) ? 0 : this.world.level.chalk - chalkUsed(this.state); }
  private showChalk(): void { this.hud.setChalk(this.chalk, this.world.level.chalk); }

  /** The large board: a line for every room that is done. A new one is written while you watch. */
  private board(): void {
    this.hand = { at: 0, now: 0, long: 0 }; if (!this.world.level.proof) return;
    const n = roomsDone(this.solved), lines = [PROOF.title, ...PROOF.lines.slice(0, n)], old = n <= this.save.proof;
    if (!old) this.hand = { at: 1.6, now: 0, long: lines[n]!.length * 0.075 }; this.view.proof(lines, old ? 1 : 0);
  }
  private invisible(dt: number): void {
    const h = this.hand; if (!h.long || this.view.page > 0.2) return;
    const was = h.now; h.now += dt; if (h.now < h.at) return;
    if (was < h.at) this.sound.scribble(h.long);
    const n = roomsDone(this.solved), k = Math.min(1, (h.now - h.at) / h.long), part = (t: number): number => Math.floor((t - h.at) * 14);
    if (k === 1 || part(was) !== part(h.now)) this.view.proof([PROOF.title, ...PROOF.lines.slice(0, n)], k);
    if (k === 1) { this.hand.long = 0; this.save.proof = n; store(this.save); }
  }

  private wiped = false;
  private persist(): void { if (this.wiped) return; this.save.state = this.state.exited ? null : clone(this.state); const used = new Set(this.state.signs.flatMap(g => g.ink)); this.save.ink = [...this.view.ink.values()].filter(h => used.has(h.id)); store(this.save); }

  /** Writes a solved room down at once, so that it counts even when the phone closes the game on the next tick. */
  private record(to: string): void {
    const l = this.world.level, used = this.time.chalk, ink = this.state.signs.flatMap(g => g.ink).map(i => this.view.ink.get(i)).filter(h => !!h), best = this.save.solved[l.id];
    // After a reload nobody knows any more what was tried, so then only the chalk counts.
    this.grade = l.room ? (this.fresh ? this.teacher.grade(l, used) : used <= l.record ? LINES.elegant[0] : LINES.sloppy[0]) : ''; const own = this.grade === LINES.own[0], next = levelById(route(to, id => id === l.id || this.solved(id)));
    if (l.room || to === 'credits') this.save.solved[l.id] = { chalk: Math.min(used, best?.chalk ?? 99), ink: ink.length ? ink : best?.ink ?? [], ...(own || best?.own ? { own: true } : {}) };
    this.save.state = null; this.save.ink = []; if (next) this.save.level = next.id; store(this.save);
  }
  private grade = '';
  private finish(exit: string): void {
    const l = this.world.level, used = this.time.chalk, own = this.grade === LINES.own[0], to = route(exit, this.solved), next = levelById(to);
    this.hud.mode('none'); this.hud.hush(); this.sound.paper();
    if (to === 'credits') { ending(document.getElementById('ui')!, ENDING, { scribble: s => this.sound.scribble(s), done: () => this.credits() }); return; }
    if (!l.room && next) { this.open(next.id); this.enter(); return; }
    this.hud.result({ title: l.title, used, record: l.record, own, grade: this.grade, note: '' }, [
      ...(next ? [[next.room ? 'Next door' : 'Back to the hall', () => { this.open(next.id); this.enter(); }] as [string, () => void]] : []),
      ['Do it again', () => { this.open(l.id); this.enter(); }],
    ]);
  }
  /** Everything ever written drifts past, in the order of the rooms. */
  credits(): void { this.hud.mode('none'); this.sound.painted = true; this.hud.credits([...LEVELS, ...PLACES].flatMap(l => this.save.solved[l.id]?.ink ?? []), this.save.settings.comfort, () => this.visit(START)); }
  private enter(): void { this.sound.paper(); this.hud.mode('play'); }

  // ------------------------------------------------------------ settings and size
  private applySettings(): void {
    const s = this.save.settings; document.body.classList.toggle('left', s.leftHanded); document.documentElement.style.setProperty('--size', `${s.text}`);
    this.view.boil = s.boil; this.head.comfort = s.comfort; this.sound.volume = s.sound; this.sound.musicVolume = s.music; this.sound.haptics = s.vibration; this.sound.levels();
  }
  private resize(): void { this.view.resize(innerWidth, innerHeight, this.ratio); }
  private get fov(): number { const a = innerWidth / innerHeight, f = this.save.settings.fov; return a >= 1.2 ? f : Math.min(88, (2 * Math.atan(Math.tan((f * Math.PI) / 360) * Math.min(1.75, 1.2 / a)) * 180) / Math.PI); }
  /** Keeps the frame rate up: first fewer pixels, then less hatching. */
  private adapt(ms: number): void {
    if (ms > 400 || this.q.get('r')) return;
    this.slow = this.slow * 0.95 + ms * 0.05; if (++this.frames < 90) return;
    const d = this.view.detail;
    if (this.slow > 21) { this.frames = 0; if (this.ratio > 0.85) this.ratio = Math.max(0.8, this.ratio * 0.86); else if (d > 0.4) { this.view.detail = d > 0.7 ? 0.5 : 0.2; return; } else if (this.ratio > 0.6) this.ratio = 0.6; else return; this.resize(); }
    else if (this.slow < 11 && this.frames > 900 && this.ratio < this.maxRatio) { this.frames = 0; this.ratio = Math.min(this.maxRatio, this.ratio * 1.1); this.resize(); }
  }

  // ------------------------------------------------------------ what the player does
  private key(e: KeyboardEvent, down: boolean): void {
    if (down && !e.repeat && e.code === 'Escape' && this.running && !this.page) { if (!this.hud.back()) this.goBack(); return; }
    if (!this.running || this.paused || e.repeat) return;
    if (e.code === 'KeyR') this.rewind(down);
    if (!down) return;
    if (e.code === 'Space') { e.preventDefault(); if (this.page) this.closePage(); else this.toggleFreeze(); }
    if (e.code === 'KeyE') this.queue.push({ t: 'context' });
    if (e.code === 'Escape' && this.page) this.closePage();
  }
  private toggleFreeze(): void { if (this.page || this.rewinding) return; this.freeze(!this.frozen); }
  private freeze(on: boolean): void { if (on === this.frozen) return; this.queue.push({ t: 'freeze', on }); this.sound.freeze(on); }
  /** Walking lets time run again. */
  private wake(): void { if (this.running && !this.page && this.frozen) this.freeze(false); }
  private rewind(on: boolean): void {
    if (on && (this.page || !this.running || this.leaving >= 0)) return;
    if (on === this.rewinding > 0) return;
    this.sound.rewind(on);
    if (on) { this.rewinding = 1e-6; this.rewound = 0; this.notch = 0; this.touch.reset(); this.queue = []; this.hud.hush(); }
    else { this.rewinding = 0; this.view.backwards = false; this.show(this.teacher.rewound(this.rewound)); this.sound.painted = this.painted || this.state.solvedAt !== null; if (!this.frozen) this.sound.freeze(false); }
  }

  /** `without` is the sign under the finger: its own doorway should not open below it. */
  private pickAt(x: number, y: number, without = 0): ReturnType<typeof pick> { const r = this.view.ray(x, y), s = this.state; return pick(this.world, without ? { ...s, signs: s.signs.filter(g => g.id !== without) } : s, r.o, r.d); }
  /** The blackboard says a little more every time. */
  private ask(): void {
    const now = performance.now(); if (!this.hint || now - this.asked > 3000) { this.hint = Math.min(3, this.hint + 1); this.asked = now; }
    this.guide.asked(); this.quiet = 9; this.hud.say(`${this.hint} of 3. ${this.world.level.board.hints[this.hint - 1]!}`, 8); this.sound.chalkDown(); this.sound.chalkUp();
  }
  private asked = 0;
  private tap(x: number, y: number): void {
    if (!this.running || this.page || this.rewinding || this.leaving >= 0) return;
   
    this.guide.tapped(); const p = this.pickAt(x, y);
    if (!p) return;
    if (p.kind === 'board') { this.ask(); return; }
    if (p.kind === 'cat') { this.sound.purr(); this.show(this.teacher.say('cat')); return; }
    if (p.kind === 'note') { this.note(p.note as NoteKey); return; }
    if (p.kind !== 'target') {
      // Chalk does not hold here: it crumbles and falls. Far away the grains are larger, so that you still see it.
      const far = Math.max(1, Math.hypot(...p.at.map((c, i) => c - this.eye.pos[i]!)) / 2.5); this.view.chalkDust.emit(p.at, 0.06 * far, 0.35 * far, 0.016 * far, 22, 1);
      this.sound.pick(false); { const line = this.teacher.tapped(this.world, p.at); if (line || !this.world.level.chalk || this.tip || this.guide.pokes++ > 2) this.show(line); else {
        const thing = this.world.bodyIds.find(id => this.world.body[id]!.writable && !this.state.bodies[id]!.broken && ((b): boolean => p.at.every((c, i) => c > b.min[i]! - 0.02 && c < b.max[i]! + 0.02))(bodyBox(this.world, this.state, id)));
        this.quiet = 4; this.hud.say(thing ? GUIDE.wood : GUIDE.paper, 4);
      } } return;
    }
    if (p.sign !== null) {
      // Your own sign goes at once: turning back time brings it back. What Mr. Kwast wrote asks for a second tap.
      if (!this.frozen && this.state.signs.find(g => g.id === p.sign)?.by !== 'player') { this.freeze(true); this.quiet = 4; this.hud.say(GUIDE.wipe, 4); return; }
      this.queue.push({ t: 'erase', sign: p.sign }); return;
    }
    const pending = this.state.signs.some(g => g.kind === 'equals' && !g.b);
    // Without chalk, a tap on an open doorway can only mean its =.
    if (!pending && this.chalk <= 0 && this.frozen) for (const m of doorways(this.world, this.state).flat()) {
      const t = p.target; if (t.on !== 'surface' || t.id !== m.surface.id) continue;
      const at = p.at.map((c, i) => c - m.at[i]!), on = (d: V3, size: number): boolean => Math.abs(at[0]! * d[0] + at[1]! * d[1] + at[2]! * d[2]) < size / 2;
      if (on(m.right, m.size[0]) && on(m.up, m.size[1]) && this.state.signs.find(g => g.id === m.sign)?.by === 'player') { this.queue.push({ t: 'erase', sign: m.sign }); return; }
    }
    if (!pending && this.chalk <= 0) { this.hud.noChalk(); this.sound.refused(); this.freeze(true); if (!lawless(this.world, this.state)) { this.quiet = 5; this.hud.say(GUIDE.spent, 5); } return; }
    this.openPage(p.target);
  }

  // ------------------------------------------------------------ writing
  private openPage(t: Target): void {
    const half = pageSize(this.world, t), k = 0.34, target = { ...t, u: Math.max(-Math.max(0, half[0] - k), Math.min(Math.max(0, half[0] - k), t.u)), v: Math.max(-Math.max(0, half[1] - k), Math.min(Math.max(0, half[1] - k), t.v)) };
    const frame = targetFrame(this.world, this.state, target);
    this.page = { target, frame, half, strokes: [], raw: [], now: null, since: 0, reading: null, thawAfter: !this.frozen, crumble: -1 };
    const wall = pick(this.world, this.state, frame.at.map((c, i) => c + frame.normal[i]! * 0.02) as V3, frame.normal);
    this.leanEye = pageEye(frame, this.eye.quat, PAGE_TALL * frame.scale, this.fov, wall && wall.kind !== 'cat' ? wall.dist : Infinity);
    this.freeze(true); this.touch.reset(); this.hud.mode('write'); this.hud.hush(); this.view.future.set([]); this.future = '';
  }
  private closePage(): void { const p = this.page; if (!p) return; this.page = null; this.bent = true; this.sound.chalkUp(); this.view.writing(null); this.hud.mode('play'); if (p.thawAfter) this.freeze(false); }

  /** The page of a floor or a ceiling can lie a quarter or half turn from how it looks to you. This turns strokes upright, or back. */
  private turned(raw: InkPoint[][], back = false): InkPoint[][] {
    const f = this.page!.frame, r = new THREE.Vector3(1, 0, 0).applyQuaternion(this.leanEye!.quat), a = Math.round(Math.atan2(r.dot(new THREE.Vector3(...f.up)), r.dot(new THREE.Vector3(...f.right))) / (Math.PI / 2)) * (Math.PI / 2), c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a)) * (back ? 1 : -1);
    return c === 1 ? raw : raw.map(k => k.map(([x, y, w]) => [x * c - y * s, x * s + y * c, w] as InkPoint));
  }
  private onPage(x: number, y: number): [number, number] {
    const { frame: f, half } = this.page!, r = this.view.ray(x, y), n = new THREE.Vector3(...f.normal), o = new THREE.Vector3(...r.o), d = new THREE.Vector3(...r.d), at = new THREE.Vector3(...f.at);
    const q = o.addScaledVector(d, at.clone().sub(o).dot(n) / Math.min(-1e-3, d.dot(n))).sub(at), t = this.page!.target, m = 0.05;
    const u = q.dot(new THREE.Vector3(...f.right)) / f.scale, v = q.dot(new THREE.Vector3(...f.up)) / f.scale;
    return [Math.max(-half[0] + m - t.u, Math.min(half[0] - m - t.u, u)), Math.max(-half[1] + m - t.v, Math.min(half[1] - m - t.v, v))];
  }
  private grab(x: number, y: number): boolean {
    if (!this.running || this.rewinding) return this.rewinding > 0;
    if (this.page) {
      if (this.page.crumble >= 0 || this.lean < 0.5) return true;
      const [u, v] = this.onPage(x, y); this.page.now = [[u, v, 0.5]]; this.page.raw.push(this.page.now); this.lastDrag = { x, y, t: performance.now() }; this.sound.chalkDown(); this.redraw(); return true;
    }
    if (!this.frozen) return false;
    const p = this.pickAt(x, y);
    if (p?.kind !== 'target' || p.sign === null) return false;
    // So close by, the sign fills the screen: then a finger looks around. A tap still wipes.
    if (p.dist < 1.1 * targetFrame(this.world, this.state, p.target).scale) return false;
    const g = this.state.signs.find(s => s.id === p.sign)!, t = p.which ? g.b! : g.a;
    this.moving = { sign: p.sign, which: p.which, from: [x, y], far: false, du: t.u - p.target.u, dv: t.v - p.target.v };
    return true;
  }
  private drag(x: number, y: number, pressure: number): void {
    const now = performance.now();
    if (this.moving) {
      const m = this.moving; if (!m.far && Math.hypot(x - m.from[0], y - m.from[1]) < 12) return;
      m.far = true; const p = this.pickAt(x, y, m.sign); if (p?.kind !== 'target') return;
      const half = pageSize(this.world, p.target), k = 0.2, t = { ...p.target, u: Math.max(-half[0] + k, Math.min(half[0] - k, p.target.u + m.du)), v: Math.max(-half[1] + k, Math.min(half[1] - k, p.target.v + m.dv)) };
      const g = this.state.signs.find(s => s.id === m.sign), other = g && (m.which ? g.a : g.b);
      if (!g || (other && (other.on !== t.on || other.id === t.id)) || whyNot(this.world, this.state, g.kind, t, g)) return;
      this.queue = this.queue.filter(c => c.t !== 'move'); this.queue.push({ t: 'move', sign: m.sign, which: m.which, target: t }); return;
    }
    const pg = this.page; if (!pg?.now || !this.lastDrag) return;
    const [u, v] = this.onPage(x, y), l = pg.now[pg.now.length - 1]!, dt = Math.max(1, now - this.lastDrag.t), sp = Math.hypot(x - this.lastDrag.x, y - this.lastDrag.y) / dt;
    this.sound.chalkMove((sp * 1000) / innerHeight); this.lastDrag = { x, y, t: now };
    if (Math.hypot(u - l[0], v - l[1]) < 0.006) return;
    // Slow means pressed. A real pen sensor counts when there is one.
    const want = pressure !== 0.5 && pressure > 0 && pressure < 1 ? 0.3 + 0.7 * pressure : Math.max(0.25, 1 - sp * 0.34); pg.now.push([u, v, l[2] + (want - l[2]) * 0.3]);
    const at = this.toWorld(u, v); this.view.chalkDust.emit(at, 0.02, 0.12, 0.009, sp > 0.15 ? 2 : 1, 0.8); this.redraw();
  }
  private toWorld(u: number, v: number): V3 { const f = this.page!.frame; return f.at.map((c, i) => c + (f.right[i]! * u + f.up[i]! * v) * f.scale + f.normal[i]! * 0.02) as V3; }
  private redraw(): void { const p = this.page!; p.strokes = p.raw.map(s => tidy(s)); this.view.writing(p.strokes, p.frame); }
  private release(x: number, y: number): void {
    if (this.moving) {
      const m = this.moving; this.moving = null;
      if (!m.far) { const g = this.state.signs.find(s => s.id === m.sign); if (g) this.queue.push({ t: 'erase', sign: m.sign }); } else this.sound.tock();
      return;
    }
    void x; void y;
    const p = this.page; if (!p?.now) return;
    p.now = null; this.sound.chalkUp(); this.lastDrag = null; p.reading = recognize(this.turned(p.raw)); p.since = 0; this.hud.guess(p.reading.kind, p.reading.open);
  }
  private button(k: SignKind): void {
    const p = this.page; if (!p || p.now || p.crumble >= 0) return;
    const second = k === 'equals' && this.state.signs.some(g => g.kind === 'equals' && !g.b), room = Math.min(1, (Math.min(p.half[0] * 2, 9) - 0.1) / 0.8);
    p.raw = this.turned(neat(k, second ? 1 : 0), true).map(s => s.map(([x, y, w]) => [x * room, y * room, w] as InkPoint)); this.commit(k, true);
  }
  private commit(kind: SignKind, neatly = false): void {
    const p = this.page!, all = p.raw.flat(), xs = all.map(q => q[0]), ys = all.map(q => q[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    const target = { ...p.target, u: p.target.u + cx, v: p.target.v + cy }, why = whyNot(this.world, this.state, kind, target);
    if (why) { this.refuse(why); p.strokes = p.raw.map(s => tidy(s)); this.view.writing(p.strokes, p.frame); p.crumble = 0; return; }
    const id = this.save.nextInk++; this.view.ink.set(id, { id, strokes: p.raw.map(s => tidy(s).map(([a, b, c]) => [+(a - cx).toFixed(4), +(b - cy).toFixed(4), +c.toFixed(2)] as InkPoint)) });
    this.view.drawIn = neatly;
    this.queue.push({ t: 'write', kind, target, ink: id });
    p.thawAfter = false; this.closePage();
  }
  private refuse(why: Extract<SimEvent, { t: 'refused' }>['why'], heard = false): void {
    if (!heard) this.sound.refused(); if (why === 'no-chalk') this.hud.noChalk();
    const line: Partial<Record<typeof why, LineKey>> = { 'mixed-pair': 'mixed', 'same-target': 'sameTarget', 'same-sign': 'sameSign', 'no-room': 'noRoom', 'too-big': 'tooBig', 'not-yours': 'notYours', 'pair-limit': 'pairLimit' }; const k = line[why]; if (k && !heard) this.show(this.teacher.say(k), true);
  }
  private idle = 0;
  /** A line of Mr. Kwast. He keeps quiet while the guide talks, unless it answers what you just did. */
  private show(line: string | null, answer = false): void { if (!line || (this.tip && !answer)) return; const long = Math.max(3.6, 1.6 + line.length * 0.055); if (answer) this.quiet = long; this.hud.say(line, long); }
  /** The guide: what to do now, and where on the screen that is. */
  private called = '';
  private lead(dt: number, context: Now['context']): void {
    this.quiet = Math.max(0, this.quiet - dt);
    const busy = !this.running || this.paused || this.leaving >= 0 || this.rewinding > 0 || this.quiet > 0 || this.view.page > 0.3 || !this.save.settings.guide;
    const tip = this.guide.see({ world: this.world, state: this.state, dt, page: !!this.page, busy, context, solved: this.solved }); if (tip && !this.tip) this.hud.hush(); this.tip = tip;
    if (this.called !== (tip?.el ?? '')) { if (this.called) document.querySelector(this.called)?.classList.remove('call'); this.called = tip?.el ?? ''; if (this.called) document.querySelector(this.called)?.classList.add('call'); }
    if (!tip) { this.coach.show(null); return; }
    const c: Coaching = { id: tip.id, text: this.save.settings.leftHanded && (tip.hand === 'walk' || tip.hand === 'look') ? tip.text.replace(/left|right/, w => (w === 'left' ? 'right' : 'left')) : tip.text, ...(tip.title ? { title: tip.title } : {}), ...(tip.low || (tip.id === 'edit' && this.highSign()) ? { low: true } : {}), ...(tip.hand ? { hand: tip.hand } : {}) }, box = tip.el ? document.querySelector(tip.el)?.getBoundingClientRect() : null;
    if (box?.width && !tip.at) c.mark = { x: box.left + box.width / 2, y: box.top + box.height / 2, kind: 'ring', turn: 0 };
    else if (tip.at && !(this.frozen && tip.id.startsWith('goal'))) {
      const q = this.view.project(tip.at), w = innerWidth, h = innerHeight, m = 70, pause = document.querySelector('#freeze')?.getBoundingClientRect(), rewind = document.querySelector('#rewind')?.getBoundingClientRect();
      // Never under the round buttons.
      const x = Math.max(m, Math.min(w - m, q.x)), covered = !!pause && !!rewind && q.y > pause.top - 50 && x > Math.min(pause.left, rewind.left) - 40 && x < Math.max(pause.right, rewind.right) + 40, floor = covered ? pause!.top - 60 : h - m;
      const inside = !covered && q.ahead && q.x > m && q.x < w - m && q.y > (tip.low ? 60 : m) && q.y < h - 40, y = Math.max(tip.low ? m : m + 40, Math.min(floor, q.y));
      // Out of view: an arrow at the edge, that says which way to turn.
      c.mark = inside ? { x: q.x, y: q.y, kind: tip.tap ? 'tap' : 'arrow', turn: 0 } : { x, y, kind: 'arrow', turn: (Math.atan2(-(q.x - x) || (x > w / 2 ? -1 : 1) * 0.01, q.y - y) * 180) / Math.PI };
    }
    this.coach.show(c, !!this.half);
  }
  /** Is one of your signs where the card at the top would cover it? */
  private highSign(): boolean { return this.state.signs.some(g => g.by === 'player' && [g.a, g.b].some(t => { if (!t) return false; const q = this.view.project(targetFrame(this.world, this.state, t).at); return q.ahead && q.y > 0 && q.y < innerHeight * 0.36 && q.x > 0 && q.x < innerWidth; })); }
  /** One of the six drawings in the margins. */
  private note(k: NoteKey): void { const seen = this.save.notes; if (!seen.includes(k)) { seen.push(k); store(this.save); } this.sound.paper(); this.hud.say(`${NOTES[k].text}${seen.length > 1 ? `  (${seen.length} of ${Object.keys(NOTES).length})` : ''}`, 7); }

  // ------------------------------------------------------------ time
  private hear(ev: SimEvent[]): void {
    for (const e of ev) {
      // Walking against a mouth that does not fit refuses on every tick: once is enough. Commands in frozen time always count.
      if (e.t === 'refused') { const since = this.state.tick - this.lastRefusal; if (since > 0 && since < 60) continue; this.lastRefusal = this.state.tick; }
      this.ears.hear(e, this.world, this.state);
      switch (e.t) {
        case 'wrote': this.unsaved = AUTOSAVE; break;
        case 'refused': this.refuse(e.why, true); if (e.why === 'no-room' && e.id && e.id === this.state.player.holding) { this.quiet = 4; this.hud.say(GUIDE.noPlace, 4); } if (e.id && this.world.surface[e.id]) this.view.balk(e.id); break;
        case 'passed': {
          // Signs only change at the start of a tick, so the doorway is still as it was.
          const pair = e.who === 'player' && doorways(this.world, this.state).find(([m]) => m.sign === e.sign);
          if (pair) this.head.pass(gate(pair[e.from]!, pair[e.from ? 0 : 1]!), this.prev, this.state);
          // Looking down into a floor means looking straight up when you come out. The head finds the horizon by itself, unless a finger turns it.
          if (pair && Math.abs(this.state.player.pitch) > 0.5) this.upright = 1.6;
          break;
        }
        case 'jumped': for (const o of [this.prev.player, this.prev.bodies[e.body]!]) o.pos = o.pos.map((c, i) => c + e.by[i]!) as V3; break;
        case 'landed': {
          const b = e.who === 'player' ? null : this.world.body[e.who]!, m = b ? bodyMass(this.world, this.state, e.who) : 2 * this.state.player.scale ** 3; if (!b) break;
          this.view.jolt(e.who, e.at, e.speed * Math.min(1, 0.3 + m / 6), Math.max(b.size[0], b.size[2]) * bodyScale(this.state, e.who)); this.quake((e.speed * m) / 60, e.at); break;
        }
        case 'broke': this.quake(e.speed / 20, this.state.bodies[e.id]?.pos ?? this.state.player.pos); break;
        case 'pushing': this.pushing = { id: e.id, moved: e.moved }; break;
        case 'exit': this.leaving = 0; this.record(e.to); this.exitTo = e.to; this.touch.reset(); this.hud.mode('none'); this.sound.scrape(0, false); break;
        default: break;
      }
    }
  }
  private quake(force: number, at: V3): void { const d = Math.hypot(...at.map((c, i) => c - this.state.player.pos[i]!)); this.shake = Math.max(this.shake, Math.min(1, force) / (1 + d * 0.12)); }
  private lastRefusal = -99; private shake = 0; private exitTo = '';

  private frame(ms: number): void {
    requestAnimationFrame(t => this.frame(t));
    const raw = this.last ? ms - this.last : 16; this.last = ms;
    if (!document.hidden && !this.held) this.advance(raw);
  }
  /** Seconds left in which the head goes back to the horizon after a doorway. */
  private upright = 0; private bent = false;
  /** Tests hold the clock and advance it themselves. */
  held = false;
  advance(raw: number, draw = true): void {
    const dt = Math.min(0.1, raw / 1000);
    this.clock += dt; if (this.running) this.adapt(raw);
    const look = this.touch.takeLook(dt), s = this.save.settings, k = (s.sensitivity * 2.6) / Math.max(innerWidth, 420);
    const intent: Intent = { move: this.running && !this.paused ? this.touch.walk() : [0, 0], look: [look[0] * k, look[1] * k * (s.invert ? 1 : -1)], commands: [] };
    if (look[0] || look[1] || this.page) this.upright = 0;
    // Whoever bent over a page and walks on looks ahead again.
    if (look[1]) this.bent = false; else if (this.bent && !this.page && Math.hypot(...intent.move) > 0.5) { this.bent = false; if (Math.abs(this.state.player.pitch) > 0.35) this.upright = 1.4; }
    if (this.upright > 0 && !this.rewinding && !this.paused && !this.frozen && this.leaving < 0) { this.upright -= dt; intent.look[1] -= this.state.player.pitch * (1 - Math.exp(-dt * 3.2)); }

    if (this.rewinding > 0) {
      // Slow at first, faster the longer the button is held.
      this.view.backwards = true; if (this.notch > 0) this.notch = Math.max(1e-6, this.notch - dt); else { this.rewinding += dt; this.acc += dt * Math.min(6, 1 + this.rewinding * 0.9); }
      if (this.notch > 0 && this.notch <= 1e-6) this.acc = TICK;
      while (this.acc >= TICK) {
        this.acc -= TICK; this.prev = clone(this.state); let more = false;
        // Time in which nothing happened passes quickly, or holding the button seems to do nothing.
        for (let i = 0; i < 30; i++) { const was = this.state, then = this.time.before;
          if (then && this.rewound && !this.notch && written(then) !== written(was)) { this.notch = 0.7; this.rewinding = 1e-6; this.acc = 0; more = true; break; }
          this.notch = 0; more = this.time.back(); if (!more) break; this.rewound++; if (happened(was, this.state)) break; }
        if (!more) { this.acc = 0; this.prev = clone(this.state); break; }
      }
      if (this.leaving >= 0) this.leaving = -1;
    } else if (!this.paused && this.leaving < 0) {
      this.pushing = null; this.acc += dt; let first = true;
      while (this.acc >= TICK) {
        this.acc -= TICK; this.prev = clone(this.state);
        const ev = this.time.advance(first ? { ...intent, commands: this.queue.splice(0) } : { ...intent, look: [0, 0] }); first = false; const line = this.teacher.see(this.world, this.state, ev); this.show(line, ev.some(e => e.t === 'refused')); if (ev.length) this.hear(ev);
      }
      if (first && (look[0] || look[1])) { /* no tick this frame: keep the movement for the next one */ this.touch.giveBack(look); }
      this.push(dt);
    } else this.acc = 0;
    this.writing(dt); if (this.running) { this.invisible(dt); this.finale.frame(this.world, this.state, this.rewinding > 0 ? 0 : dt, this.painted); }

    const S = this.state, t = this.frozen && this.rewinding <= 0 ? 1 : this.acc / TICK, eye = this.head.see(this.prev, S, t, dt, this.fov);
    if (this.head.footstep && this.running && this.rewinding <= 0) this.sound.step(S.player.scale);
    this.shake *= Math.exp(-dt * 6); if (!s.comfort && this.shake > 0.004) { const a = this.shake * 0.05; eye.pos[0] += Math.sin(this.clock * 71) * a; eye.pos[1] += Math.sin(this.clock * 93) * a; }
    this.eye = eye; { const r = new THREE.Vector3(1, 0, 0).applyQuaternion(eye.quat); this.ears.frame(this.world, S, { pos: eye.pos, right: [r.x, r.y, r.z] }, !this.running || this.paused || this.frozen || this.rewinding > 0 || this.leaving >= 0); }
    this.lean += ((this.page ? 1 : 0) - this.lean) * (1 - Math.exp(-dt * 13)); if (!this.page && this.lean < 0.004) this.lean = 0;
    const shown = this.lean > 0 && this.leanEye ? this.blend(eye, this.leanEye, this.lean) : eye;

    this.view.still += ((this.frozen && this.rewinding <= 0 ? 1 : this.rewinding > 0 ? 0.55 : 0) - this.view.still) * (1 - Math.exp(-dt * 10));
    if (this.leaving >= 0) { this.leaving += dt; const left = this.leaving - (this.exitTo === 'credits' ? OUTSIDE : 0); this.view.page = Math.max(0, Math.min(1, left / 0.9)); if (left > 1 && this.exitTo) { const to = this.exitTo; this.exitTo = ''; this.finish(to); if (this.leaving < 0) return; } }
    else this.view.page = Math.max(0, this.view.page - (this.running ? dt * 1.15 : 0));
    if (!this.running) this.view.page = 1;
    this.view.writes = !!this.page; this.view.desk = this.page?.target.on === 'body' ? this.page.target.id : null;
    this.view.sync(this.prev, S, t, dt, this.clock, this.painted); this.foresee(); /* Behind a sheet one picture in four is enough: it saves the battery, and keeps the buttons quick on a slow phone. */ if (draw && !(this.paused && this.view.page === 0 && ++this.idle % 4)) this.view.render(shown); else this.view.aim(shown);
    if (this.running) {
      this.showChalk(); this.hud.hints(S.solvedAt === null && S.exited === null && this.world.level.id !== 'corridor'); this.hud.frozen(this.frozen); this.hud.waiting(!!this.half && this.rewinding <= 0); this.hud.rewound(this.rewinding > 0 ? this.rewound : null, this.time.length);
      if (!this.paused && this.leaving < 0 && !this.frozen && (this.unsaved += dt) > AUTOSAVE) { this.unsaved = 0; this.persist(); }
      const context = !this.page && !this.frozen && this.leaving < 0 && this.rewinding <= 0 ? contextAction(this.world, S) : null; this.hud.context(context?.do ?? null); this.lead(dt, context);
      this.sound.tick(this.frozen);
    }
    if (this.debug) this.showStats(raw);
  }
  private blend(a: Eye, b: Eye, t: number): Eye { const k = t * t * (3 - 2 * t); return { pos: a.pos.map((c, i) => c + (b.pos[i]! - c) * k) as V3, quat: a.quat.clone().slerp(b.quat, k), fov: a.fov + (b.fov - a.fov) * k }; }

  /** The groan of something too heavy. */
  private push(dt: number): void {
    const p = this.pushing; this.sound.scrape(p ? 1 : 0, !!p?.moved); if (!p) { this.pushed = 0; return; }
    if (!p.moved) { this.pushed += dt; if (Math.random() < dt * 7) this.view.shiver(p.id); }
  }

  private writing(dt: number): void {
    const p = this.page; if (!p) return;
    if (p.crumble >= 0) { p.crumble += dt * 2.4; this.view.fadeWriting(1 - p.crumble); if (p.crumble >= 1) { this.guide.failed(); p.crumble = -1; p.raw = []; p.strokes = []; p.reading = null; this.view.writing(null); } return; }
    if (p.now || !p.reading) return;
    p.since += dt; if (p.since < (p.reading.open ? WAIT : 0.12)) return;
    let k = p.reading.kind; p.reading = null; this.hud.guess(null, false);
    if (k === 'minus' && this.half && whyNot(this.world, this.state, 'minus', p.target) === 'no-chalk' && secondHalf(this.turned(p.raw))) { k = 'equals'; p.raw = this.turned(pairUp(this.turned([p.raw.reduce((a, b) => (b.length > a.length ? b : a))])[0]!), true); }
    if (k === 'equals' && this.half && !secondHalf(this.turned(p.raw))) k = null;
    if (k && this.world.level.signs.includes(k)) this.commit(k); else { this.sound.erase(); p.crumble = 0; }
  }

  /** While time stands still: the dotted line of the next 2.5 seconds, from the real simulation. */
  private foresee(): void {
    const S = this.state, key = this.frozen && !this.page && this.rewinding <= 0 ? `${S.tick}|${S.signs.map(g => `${g.id}${g.kind}${g.a.id}${g.a.u.toFixed(2)}${g.a.v.toFixed(2)}${g.b ? g.b.id + g.b.u.toFixed(2) + g.b.v.toFixed(2) : ''}`).join()}` : '';
    if (key === this.future) return; this.future = key; if (!key) { this.view.future.set([]); return; }
    const f = predict(this.world, S, 150, 3), far = (p: number[][]): boolean => p.some(q => Math.hypot(...q.map((c, i) => c - p[0]![i]!)) > 0.12), feet = S.player.scale * 0.8 * S.player.grav;
    this.view.future.set([...Object.values(f.bodies).filter(far), ...(far(f.player) ? [f.player.map(q => [q[0]!, q[1]! - feet, q[2]!])] : [])]);
  }

  // ------------------------------------------------------------ debug
  private debugBar(): void { const d = this.hud.debug; d.classList.remove('hidden'); const t = document.createElement('span'), s = document.createElement('select'); s.append(...[...PLACES, ...LEVELS].map(l => new Option(l.id, l.id, false, l.id === this.world.level.id))); s.onchange = () => { this.open(s.value); this.hud.clear(); this.running = true; this.enter(); }; d.append(t, s); }
  private shown = 0;
  private showStats(ms: number): void { this.shown = this.shown * 0.9 + ms * 0.1; const s = this.view.stats; (this.hud.debug.firstChild as HTMLElement).textContent = `${this.shown.toFixed(1)} ms  ${s.calls} calls  ${(s.triangles / 1000).toFixed(0)}k tris  ${Math.round(s.width * this.ratio)}×${Math.round(s.height * this.ratio)}  tick ${this.state.tick} `; }
}
/** Whether anything but the clock and the eyes of the player differs. */
/** Which signs there are. Where they stand does not count: dragging one is a single change. */
const written = (s: WorldState): string => s.signs.map(g => g.id + (g.b ? '=' : '')).join();
const happened = (a: WorldState, b: WorldState): boolean => {
  const far = (p: V3, q: V3): boolean => p.some((n, i) => Math.abs(n - q[i]!) > 1e-4);
  return far(a.player.pos, b.player.pos) || a.player.holding !== b.player.holding || JSON.stringify(a.signs) !== JSON.stringify(b.signs) || Object.entries(a.bodies).some(([k, o]) => far(o.pos, b.bodies[k]!.pos)) || Object.entries(a.mechs).some(([k, m]) => m.active !== b.mechs[k]!.active);
};
