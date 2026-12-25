import { PLAYER, type Command, type Intent, type LevelData, type SignKind, type Target, type V3, type WorldState } from '../../src/contracts';
import { bodyBox, bodyScale, chalkUsed, clone, compile, doorways, exitBox, gate, mapPoint, pick, start, step, targetFrame, whyNot, type World } from '../../src/sim';

/**
 * Searches a level by exploring: it remembers one way to reach every clearly different situation, starts again from
 * situations it has seen least, and tries what a player can do. It knows nothing about the intended solution.
 * It can prove that something is possible. That something is impossible it can only make likely, by how much it has seen.
 */
export type Move =
  /** Part of a recorded solution, from which the search looks around. */
  | { do: 'play'; intents: Intent[] }
  | { do: 'walk'; dir: number; ticks: number }
  | { do: 'go'; to: V3; ticks: number }
  | { do: 'wait'; ticks: number }
  | { do: 'back'; dir: number; ticks: number }
  | { do: 'use'; at: V3 }
  | { do: 'write'; kind: SignKind; target: Target }
  | { do: 'erase'; kind: SignKind; on: string }
  | { do: 'shift'; kind: SignKind; on: string; target: Target };

export interface Limits { chalk?: number; /** Refuses a sign on a target, for asking what happens without it. */ forbid?: (kind: SignKind, t: Target, w: World, s: WorldState) => boolean; without?: string[] }
export interface Found { moves: Move[]; ticks: number; peak: number; key: string }
export interface Report { cells: number; ticks: number; found: Found[] }

export function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const eyeOf = (s: WorldState): V3 => [s.player.pos[0], s.player.pos[1] + s.player.grav * (PLAYER.eye - PLAYER.height / 2) * s.player.scale, s.player.pos[2]];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const unit = (v: V3): V3 => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };

/** Whether the player can tap this place from where they stand, also through one doorway. */
export function sees(w: World, s: WorldState, t: Target): boolean {
  const eye = eyeOf(s), f = targetFrame(w, s, t), aims: V3[] = [f.at, ...doorways(w, s).flatMap(([a, b]) => [mapPoint(gate(b, a), f.at), mapPoint(gate(a, b), f.at)])];
  return aims.some(at => { const p = pick(w, s, eye, unit(sub(at, eye))); return p?.kind === 'target' && p.target.on === t.on && p.target.id === t.id; });
}

/** The door back to the corridor is no way out. */
const out = (w: World, s: WorldState): boolean => w.level.exits.find(x => x.id === s.exited)!.to !== 'corridor';

/** Runs one move. Returns the ticks it took, or 0 when it does nothing. */
export function perform(w: World, s: WorldState, m: Move, each?: (i: Intent) => void): number {
  let n = 0;
  const tick = (i: Partial<Intent>): void => { const it: Intent = { move: [0, 0], look: [0, 0], commands: [], ...i }; each?.(it); step(w, s, it); n++; };
  const turn = (yaw: number): [number, number] => { let d = yaw - s.player.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); return [-d * s.player.grav, -s.player.pitch]; };
  const does = (c: Command): number => { tick({ commands: [c] }); return n; };
  const holder = (kind: SignKind, on: string) => s.signs.find(g => g.kind === kind && (g.a.id === on || g.b?.id === on));
  switch (m.do) {
    // A piece of a recording may start from somewhere else than it was made, and then what it writes on can be out of sight.
    case 'play': for (const i of m.intents) { if (s.exited) break; tick({ ...i, commands: i.commands.filter(c => (c.t !== 'write' && c.t !== 'move') || sees(w, s, c.target)) }); } return n;
    case 'wait': for (let i = 0; i < m.ticks && !s.exited; i++) tick({}); return n;
    case 'walk': case 'back': for (let i = 0; i < m.ticks && !s.exited; i++) tick({ move: [0, m.do === 'walk' ? 1 : -1], look: i ? [0, 0] : turn(m.dir) }); return n;
    case 'go': {
      let stuck = 0;
      for (let i = 0; i < m.ticks && !s.exited && stuck < 8; i++) {
        const d = sub(m.to, s.player.pos), far = Math.hypot(d[0], d[2]); if (far < 0.12) break;
        const was = s.player.pos; tick({ move: [0, Math.min(1, far * 3)], look: turn(Math.atan2(-d[0], -d[2])) });
        // Through a doorway the goal means nothing any more; one more step, and look around again.
        const went = Math.hypot(s.player.pos[0] - was[0], s.player.pos[2] - was[2]); if (went > 1) { tick({ move: [0, 1] }); break; }
        stuck = went < 0.004 ? stuck + 1 : 0;
      }
      return n;
    }
    case 'use': { const d = sub(m.at, s.player.pos), look = turn(Math.atan2(-d[0], -d[2])); tick({ look, commands: [{ t: 'context' }] }); return n; }
    case 'write': return whyNot(w, s, m.kind, m.target) || !sees(w, s, m.target) ? 0 : does({ t: 'write', kind: m.kind, target: m.target, ink: 0 });
    case 'erase': { const g = holder(m.kind, m.on); return g && sees(w, s, g.a.id === m.on ? g.a : g.b!) ? does({ t: 'erase', sign: g.id }) : 0; }
    case 'shift': {
      const g = holder(m.kind, m.on); if (!g || g.by !== 'player') return 0; const which = g.a.id === m.on ? 0 : 1, other = which ? g.a : g.b;
      if ((which && !g.b) || (other && (other.on !== m.target.on || other.id === m.target.id)) || whyNot(w, s, g.kind, m.target, g) || !sees(w, s, m.target)) return 0;
      return does({ t: 'move', sign: g.id, which, target: m.target });
    }
  }
}

const cut = (n: number, size: number): number => Math.floor(n / size + 0.5);
const signKey = (s: WorldState): string => s.signs.map(g => `${g.kind[0]}${g.a.id}${g.b ? `~${g.b.id}` : g.kind === 'equals' ? '~' : ''}`).sort().join(',');

interface Cell { s: WorldState; from: Cell | null; move: Move | null; ticks: number; steps: number; peak: number; picked: number; keys: [string, string, string, string] }

export interface Options { seed: number; ticks: number; limits?: Limits; /** Stops at the first way out. */ first?: boolean; /** Recorded solutions to look around, as far as the limits allow them. */ along?: Intent[][]; log?: (line: string) => void }

/** What stays of a level when some of it is taken away. */
export function lessen(level: LevelData, l: Limits): LevelData {
  return { ...level, chalk: l.chalk ?? level.chalk, bodies: level.bodies.filter(b => !l.without?.includes(b.id)) };
}

export function search(level: LevelData, o: Options): Report {
  const w = compile(lessen(level, o.limits ?? {})), rnd = random(o.seed), any = <T>(xs: readonly T[]): T => xs[Math.floor(rnd() * xs.length)]!;
  const kinds = w.level.signs, forbid = o.limits?.forbid;
  // Everywhere a sign can go: nine places on a surface, one face of a body.
  const spots: Target[] = w.level.surfaces.flatMap(f => { const h = [Math.max(0, f.size[0] / 2 - 0.4), Math.max(0, f.size[1] / 2 - 0.4)] as const; return [-1, 0, 1].flatMap(u => [-1, 0, 1].map(v => ({ on: 'surface' as const, id: f.id, u: u * h[0], v: v * h[1] }))); });
  const bodies: Target[] = w.level.bodies.flatMap(b => (b.writable ? (b.writable === true ? (['+z', '-z', '+x', '-x'] as const) : b.writable).map(face => ({ on: 'body' as const, id: b.id, face, u: 0, v: 0 })) : []));
  const all = [...spots, ...bodies];

  const keysOf = (s: WorldState): Cell['keys'] => {
    const p = s.player, k = 0.8;
    return [
      `${cut(p.pos[0], k)},${cut(p.pos[1], k)},${cut(p.pos[2], k)},${p.scale}${p.grav}${p.holding ?? ''}`, signKey(s),
      w.bodyIds.map(id => { const b = s.bodies[id]!; return b.broken ? 'x' : id === p.holding ? 'h' : `${cut(b.pos[0], k)},${cut(b.pos[1], k)},${cut(b.pos[2], k)},${bodyScale(s, id)}${b.grav}${Math.floor(Math.hypot(...b.vel) / 6)}`; }).join(';'),
      w.level.mechanisms.map(m => (m.type === 'seesaw' ? `${cut(s.mechs[m.id]!.value, 0.5)}` : '') + (s.mechs[m.id]!.active ? 1 : 0)).join(''),
    ];
  };
  const cells = new Map<string, Cell>(), list: Cell[] = [], seen = [new Map<string, number>(), new Map<string, number>(), new Map<string, number>(), new Map<string, number>()], found = new Map<string, Found>();
  const done = new Set<string>(); let spent = 0;
  const put = (s: WorldState, from: Cell | null, move: Move | null, ticks: number): Cell => {
    const keys = keysOf(s), key = keys.join('|'), old = cells.get(key), steps = (from?.steps ?? 0) + 1, peak = Math.max(from?.peak ?? 0, chalkUsed(s));
    if (old && old.steps <= steps) return { s, from, move, ticks: (from?.ticks ?? 0) + ticks, steps, peak, picked: 0, keys };
    const c: Cell = { s: clone(s), from, move, ticks: (from?.ticks ?? 0) + ticks, steps, peak, picked: old?.picked ?? 0, keys };
    if (old) list[list.indexOf(old)] = c; else { list.push(c); keys.forEach((k, i) => seen[i]!.set(k, seen[i]!.get(k) ?? 0)); }
    cells.set(key, c); return c;
  };
  /** Little visited situations first; new states of doors and buttons most of all. */
  const choose = (): Cell => {
    let best = list[0]!, least = Infinity;
    for (let i = 0; i < 14; i++) {
      const c = any(list), v = Math.log1p(c.picked) * 1.5 + c.keys.reduce((n, k, j) => n + Math.log1p(seen[j]!.get(k)!) * [0.4, 0.6, 0.5, 0.8][j]!, 0) + c.steps * 0.02 + rnd();
      if (v < least) { least = v; best = c; }
    }
    best.picked++; best.keys.forEach((k, j) => seen[j]!.set(k, seen[j]!.get(k)! + 1)); return best;
  };
  const points = (s: WorldState): V3[] => {
    const out: V3[] = w.level.exits.map(x => { const b = exitBox(w, s, x.id); return b.min.map((n, i) => (n + b.max[i]!) / 2) as V3; });
    for (const m of w.level.mechanisms) if (m.type === 'button') out.push(m.at); else if (m.type === 'door' || m.type === 'zone') out.push(m.min.map((n, i) => (n + m.max[i]!) / 2) as V3); else if (m.type === 'seesaw') for (const n of [...m.notches, 0, -m.preload.at]) for (const side of [0, m.side]) out.push(m.axis === 'x' ? [m.pivot[0] + n, m.pivot[1], m.pivot[2] + side] : [m.pivot[0] + side, m.pivot[1], m.pivot[2] + n]);
    for (const id of w.bodyIds) { const b = bodyBox(w, s, id), at: V3 = [...s.bodies[id]!.pos], r = 0.35 * s.player.scale; out.push(at, [b.min[0] - r, at[1], at[2]], [b.max[0] + r, at[1], at[2]], [at[0], at[1], b.min[2] - r], [at[0], at[1], b.max[2] + r]); }
    for (const [a, b] of doorways(w, s)) for (const m of [a, b]) out.push(m.at.map((n, i) => n - m.out[i]!) as V3, m.at.map((n, i) => n + m.out[i]! * 0.8) as V3);
    return out;
  };
  const near = (s: WorldState): V3 | null => { let best: V3 | null = null, d = Infinity; for (const id of w.bodyIds) { const x = Math.hypot(...sub(s.bodies[id]!.pos, s.player.pos)); if (x < d) { d = x; best = [...s.bodies[id]!.pos]; } } return best; };
  const sign = (s: WorldState): Move | null => {
    const r = rnd(), have = s.signs;
    if (have.length && r < 0.25) { const g = any(have); return { do: 'erase', kind: g.kind, on: g.b && rnd() < 0.5 ? g.b.id : g.a.id }; }
    const half = have.find(g => g.kind === 'equals' && !g.b), kind = half ? 'equals' : any(kinds), t = any(half ? (half.a.on === 'surface' ? spots : bodies) : bodies.length && rnd() < 0.5 ? bodies : all);
    if (!t || forbid?.(kind, t, w, s)) return null;
    const mine = have.filter(g => g.by === 'player');
    if (mine.length && r < 0.5) { const g = any(mine); return forbid?.(g.kind, t, w, s) ? null : { do: 'shift', kind: g.kind, on: g.b && rnd() < 0.5 ? g.b.id : g.a.id, target: t }; }
    return { do: 'write', kind, target: t };
  };
  const move = (s: WorldState): Move | null => {
    const r = rnd();
    if (r < 0.3) return sign(s);
    if (r < 0.4) return { do: 'wait', ticks: any([10, 30, 60, 150, 300]) };
    if (r < 0.52) { const at = s.player.holding ? any(points(s)) : near(s); return at && { do: 'use', at }; }
    if (r < 0.76) return { do: 'go', to: any(points(s)), ticks: 240 };
    if (w.driven.length && r < 0.8) return { do: 'back', dir: (Math.floor(rnd() * 8) * Math.PI) / 4, ticks: any([30, 90, 240]) };
    return { do: 'walk', dir: (Math.floor(rnd() * 8) * Math.PI) / 4, ticks: any([8, 20, 45, 90]) };
  };

  const root = put(start(w), null, null, 0);
  for (const record of o.along ?? []) {
    const s = start(w); let at = root, part: Intent[] = [];
    const next = (): void => { if (part.length) { at = put(s, at, { do: 'play', intents: part }, part.length); part = []; } };
    play: for (const i of record) {
      for (const c of i.commands) {
        if ((c.t === 'write' || c.t === 'move') && c.target.on === 'body' && !s.bodies[c.target.id]) break play; // Taken away for this question.
        const g = c.t === 'move' ? s.signs.find(x => x.id === c.sign) : undefined;
        if (c.t === 'write' && (forbid?.(c.kind, c.target, w, s) || whyNot(w, s, c.kind, c.target))) break play;
        if (c.t === 'move' && (!g || forbid?.(g.kind, c.target, w, s))) break play;
      }
      const had = s.signs, held = s.player.holding; step(w, s, i); part.push(i);
      if (s.exited) break; // This one we know.
      if (part.length >= 20 || s.signs !== had || s.player.holding !== held) next();
    }
    next();
  }
  while (spent < o.ticks) {
    let at = choose(); const s = clone(at.s);
    for (let i = 0; i < 9; i++) {
      const m = move(s); if (!m) continue;
      const n = perform(w, s, m); spent += n || 1; if (!n) continue;
      at = put(s, at, m, n);
      if (s.exited && !out(w, s)) break;
      if (s.exited) {
        const moves: Move[] = []; for (let c: Cell | null = at; c?.move; c = c.from) moves.unshift(c.move);
        const rough = replay(level, o.limits ?? {}, moves); if (!rough) throw new Error('a solution that does not replay');
        if (done.has(rough.key)) break; done.add(rough.key);
        const f = shrink(level, o.limits ?? {}, moves), old = found.get(f.key); if (!old || f.ticks < old.ticks) { found.set(f.key, f); if (!old) o.log?.(`${f.peak} chalk, ${(f.ticks / 60).toFixed(0)} s: ${f.key}`); }
        if (o.first) return { cells: list.length, ticks: spent, found: [...found.values()] };
        break;
      }
    }
  }
  return { cells: list.length, ticks: spent, found: [...found.values()] };
}

/** Plays moves from the start. Null when they do not lead out. The key names every set of signs that was there long enough to matter. */
export function replay(level: LevelData, l: Limits, moves: Move[], each?: (i: Intent) => void): Found | null {
  const w = compile(lessen(level, l)), s = start(w), key: string[] = []; let ticks = 0, peak = 0, now = '', since = 0;
  const own = (): string => s.signs.filter(g => g.by === 'player' && (g.kind !== 'equals' || g.b)).map(g => `${mark(g.kind)} ${g.b ? [g.a.id, g.b.id].sort().join('~') : g.a.id}`).sort().join(' + ');
  for (const m of moves) {
    ticks += perform(w, s, m, each); peak = Math.max(peak, chalkUsed(s));
    const is = own(); if (is !== now || s.exited) { if (now && ticks - since > 20 && !key.includes(now)) key.push(now); if (is !== now) { now = is; since = ticks; } }
    if (s.exited && !out(w, s)) return null;
    if (s.exited) return { moves, ticks, peak, key: key.join(', then ') || 'nothing' };
  }
  return null;
}
export const mark = (k: SignKind): string => ({ minus: '−', equals: '=', double: '×2' })[k];

/** Leaves out pairs that only undo each other, and moves of a sign that could have been written there at once. */
function simplify(level: LevelData, l: Limits, best: Found): Found {
  for (let i = 0; i < best.moves.length; i++) {
    const m = best.moves[i]!; if (m.do !== 'write' && m.do !== 'use') continue;
    for (let j = i + 1; j < best.moves.length; j++) {
      const q = best.moves[j]!; if (q.do !== 'erase' && q.do !== 'shift' && q.do !== 'use') continue;
      const rest = best.moves.filter((_, k) => k !== i && k !== j), tries = [rest, ...(q.do === 'shift' && m.do === 'write' && q.kind === m.kind ? [best.moves.flatMap((x, k) => (k === i ? [] : k === j ? [{ ...m, target: q.target }] : [x])), best.moves.flatMap((x, k) => (k === j ? [] : k === i ? [{ ...m, target: q.target }] : [x]))] : [])];
      const r = tries.map(t => replay(level, l, t)).find(r => r && r.moves.length < best.moves.length); if (r) return simplify(level, l, r);
    }
  }
  return best;
}

/** Leaves out every move that is not needed. */
export function shrink(level: LevelData, l: Limits, moves: Move[]): Found {
  let best = replay(level, l, moves)!; if (!best) throw new Error('a solution that does not replay');
  for (let size = Math.max(1, best.moves.length >> 1); ; size = Math.max(1, size >> 1)) {
    let changed = false;
    for (let i = 0; i < best.moves.length; ) { const r = replay(level, l, [...best.moves.slice(0, i), ...best.moves.slice(i + size)]); if (r && r.moves.length < best.moves.length) { best = r; changed = true; } else i += size; }
    if (size === 1 && !changed) { const n = simplify(level, l, best); if (n === best) return best; best = n; }
  }
}
