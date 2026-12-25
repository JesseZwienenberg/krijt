import { TICK, type SimEvent, type V3, type WorldState } from '../contracts';
import { add, boxAt, dot, overlaps, sweep, type Box } from './geom';
import { bodyBox, bodyScale, mouthOn, playerBox, playerHalf, type Mouth } from './laws';
import { composeDir } from './rot';
import { statics, type World } from './world';

/** One direction of a doorway: in at `a`, out at `b`. A similarity: turn, move and scale by `k`. */
export interface Gate { a: Mouth; b: Mouth; k: number; flip: boolean; /** The world as something in mouth `a` meets it: with a hole. */ cut: Box[] }

const DEEP = 6;

/** Position through the gate. */
export function mapPoint(g: Gate, p: V3): V3 { return add(g.b.at, mapDir(g, add(p, g.a.at, -1)), g.k); }
/** Direction through the gate, not scaled. */
export function mapDir(g: Gate, d: V3): V3 {
  const x = dot(d, g.a.right), y = dot(d, g.a.up), z = dot(d, g.a.out);
  return add(add([-x * g.b.right[0], -x * g.b.right[1], -x * g.b.right[2]], g.b.up, y), g.b.out, -z);
}
const mapBox = (g: Gate, b: Box): Box => {
  const p = mapPoint(g, b.min), q = mapPoint(g, b.max);
  return { min: p.map((n, i) => Math.min(n, q[i]!)) as V3, max: p.map((n, i) => Math.max(n, q[i]!)) as V3 };
};

/** a minus b, as at most six boxes. */
function minus(a: Box, b: Box): Box[] {
  if (!overlaps(a, b, 1e-9)) return [a];
  const out: Box[] = [], lo = [...a.min] as V3, hi = [...a.max] as V3;
  for (const i of [0, 1, 2] as const) {
    if (b.min[i] > lo[i]) { const m = [...hi] as V3; m[i] = b.min[i]; out.push({ min: [...lo] as V3, max: m }); lo[i] = b.min[i]; }
    if (b.max[i] < hi[i]) { const m = [...lo] as V3; m[i] = b.max[i]; out.push({ min: m, max: [...hi] as V3 }); hi[i] = b.max[i]; }
  }
  return out;
}

const span = (m: Mouth, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): Box => {
  const p = [[x0, y0, z0], [x1, y1, z1]].map(([x, y, z]) => add(add(add(m.at, m.right, x), m.up, y), m.out, z));
  return { min: p[0]!.map((n, i) => Math.min(n, p[1]![i]!)) as V3, max: p[0]!.map((n, i) => Math.max(n, p[1]![i]!)) as V3 };
};
/** Bores a tunnel behind the mouth, with walls of its own. */
function bore(m: Mouth, solid: readonly Box[]): Box[] {
  const w = m.size[0] / 2, h = m.size[1] / 2, hole = span(m, -w, w, -h, h, -DEEP, 0);
  return [...solid.flatMap(b => minus(b, hole)), span(m, -w - 1, -w, -h, h, -DEEP, 0), span(m, w, w + 1, -h, h, -DEEP, 0), span(m, -w - 1, w + 1, -h - 1, -h, -DEEP, 0), span(m, -w - 1, w + 1, h, h + 1, -DEEP, 0)];
}

/** Both mouths of every complete doorway. */
export function doorways(w: World, s: WorldState): [Mouth, Mouth][] {
  const out: [Mouth, Mouth][] = [];
  for (const g of s.signs) if (g.kind === 'equals' && g.a.on === 'surface' && g.b?.on === 'surface') out.push([mouthOn(s, w.surface[g.a.id]!, g.a, g.id, 0), mouthOn(s, w.surface[g.b.id]!, g.b, g.id, 1)]);
  return out;
}
export const gate = (a: Mouth, b: Mouth, cut: Box[] = []): Gate => ({ a, b, k: b.scale / a.scale, flip: a.minus !== b.minus, cut });

/** What everything moves through during one tick: walls, and the doorways in them. */
export class Space {
  readonly solid: Box[]; readonly gates: Gate[] = [];
  constructor(readonly w: World, readonly s: WorldState) {
    this.solid = statics(w, s);
    for (const [a, b] of doorways(w, s)) this.gates.push(gate(a, b, bore(a, this.solid)), gate(b, a, bore(b, this.solid)));
  }

  /** The doorway something is in or right in front of, if it may pass. */
  at(who: string, box: Box, reach = 0): Gate | null {
    for (const g of this.gates) {
      const [front, back] = ends(box, g.a, g.a.out);
      if (front <= 1e-6 || back > reach + 1e-6) continue;
      if (!overlaps(box, span(g.a, -g.a.size[0] / 2, g.a.size[0] / 2, -g.a.size[1] / 2, g.a.size[1] / 2, -DEEP, reach + 0.01))) continue;
      if (this.may(who, g)) return g;
    }
    return null;
  }

  /** Whether it fits through both mouths and stays within the limits of size. */
  may(who: string, g: Gate): boolean {
    const { w, s } = this, e = 1e-6;
    const fits = (h: V3, m: Mouth): boolean => 2 * Math.abs(dot(h, m.right)) <= m.size[0] + e && 2 * Math.abs(dot(h, m.up)) <= m.size[1] + e;
    if (who === 'player') {
      const k = s.player.scale * g.k;
      if (k > 2 + e || k < 0.5 - e || !fits(playerHalf(s.player.scale), g.a) || !fits(playerHalf(k), g.b)) return false;
      return !s.player.holding || this.may(s.player.holding, g);
    }
    if (w.body[who]!.rail || w.body[who]!.strappedTo) return false;
    const k = s.bodies[who]!.scale * g.k, now = bodyScale(s, who) * g.k;
    const b = bodyBox(w, s, who), h: V3 = [(b.max[0] - b.min[0]) / 2, (b.max[1] - b.min[1]) / 2, (b.max[2] - b.min[2]) / 2];
    return Math.max(k, now) <= 4 + e && Math.min(k, now) >= 0.25 - e && fits(h, g.a);
  }

  /** The walls as they are for this box. */
  walls(who: string, box: Box, reach = 0): readonly Box[] { return this.at(who, box, reach)?.cut ?? this.solid; }

  /** How far something may move along an axis, here and on the other side of a doorway at the same time. */
  move(who: string, box: Box, axis: 0 | 1 | 2, d: number, bodies: readonly { id: string; box: Box }[] = []): number {
    if (d === 0) return 0;
    const g = this.at(who, box, Math.abs(d) + 0.01);
    let got = sweep(box, axis, d, g?.cut ?? this.solid);
    if (bodies.length) got = sweep(box, axis, got, bodies.map(b => b.box));
    if (g && who !== 'player') {
      const v: V3 = [0, 0, 0]; v[axis] = 1;
      const to = mapDir(g, v), i = to.findIndex(n => Math.abs(n) > 0.5) as 0 | 1 | 2, sg = Math.sign(to[i]!), twin = mapBox(g, box), other = this.gates.find(o => o.a === g.b)!;
      let there = sweep(twin, i, got * g.k * sg, other.cut);
      if (bodies.length) there = sweep(twin, i, there, bodies.filter(b => b.id !== who).map(b => b.box));
      if (there !== got * g.k * sg) got = (there * sg) / g.k;
    }
    return got;
  }

  /** Slides something that hangs over the edge of a mouth gently towards its middle, so that nobody has to aim. */
  centre(who: string, box: Box, dt: number): V3 {
    const push: V3 = [0, 0, 0];
    for (const g of this.gates) {
      const [front, back] = ends(box, g.a, g.a.out);
      if (front <= 1e-6 || back > 1.2 || !this.may(who, g)) continue;
      const c = add(mid(box), g.a.at, -1);
      const off = ([[g.a.right, 0], [g.a.up, 1]] as const).map(([d, i]) => { const x = dot(c, d), h = Math.abs(dot(half(box), d)), over = Math.abs(x) + h - g.a.size[i] / 2; return { d, x, over, near: Math.abs(x) < g.a.size[i] / 2 + 0.05 }; });
      if (!off.every(o => o.near)) continue;
      for (const o of off) if (o.over > 0 && Math.abs(o.d[1]) < 0.5) { const m = -Math.sign(o.x) * Math.min(o.over + 1e-4, 2.4 * dt); for (const i of [0, 1, 2] as const) push[i] += o.d[i] * m; }
    }
    return push;
  }

  /** A barricade that is hit hard enough breaks, and what hit it flies on. */
  smash(box: Box, axis: 0 | 1 | 2, v: number, ev: SimEvent[]): boolean {
    const far = sweep(box, axis, Math.sign(v) * 0.6, this.solid); // up to the next wall
    let any = false;
    for (const m of this.w.level.mechanisms) if (m.type === 'barricade' && !this.s.mechs[m.id]!.active && Math.abs(v) >= m.speed - 1e-6 && sweep(box, axis, far + Math.sign(v) * 0.02, [m]) === far) {
      this.s.mechs[m.id]!.active = true; any = true;
      for (const list of [this.solid, ...this.gates.map(g => g.cut)]) for (let i = list.length - 1; i >= 0; i--) { const b = list[i]!; if (b === m || (b.min.every((n, j) => n >= m.min[j]!) && b.max.every((n, j) => n <= m.max[j]!))) list.splice(i, 1); }
      ev.push({ t: 'broke', id: m.id, speed: Math.abs(v) });
    }
    return any;
  }

  /** Moves everything whose middle has passed a mouth to the other side. */
  pass(ev: SimEvent[]): void {
    const { w, s } = this, p = s.player;
    for (const id of w.bodyIds) {
      const b = s.bodies[id]!;
      if (b.broken || id === p.holding) continue;
      const g = this.crossed(id, bodyBox(w, s, id), b.pos, b.vel);
      if (!g) continue;
      b.pos = mapPoint(g, b.pos); b.vel = capped(mapDir(g, b.vel), g.k); this.carry(id, g);
      ev.push({ t: 'passed', who: id, sign: g.a.sign, from: g.a.which, scale: g.k, flipped: g.flip });
    }
    const g = this.crossed('player', playerBox(s), p.pos, p.vel);
    if (!g) return;
    const k = p.scale * g.k, h = playerHalf(k), to = mapPoint(g, p.pos), cut = this.gates.find(o => o.a === g.b)!.cut;
    // The player stays upright, so there may be less room than for something that turns along: keep inside the mouth, then step out.
    for (const [d, i] of [[g.b.right, 0], [g.b.up, 1]] as const) { const x = dot(add(to, g.b.at, -1), d), m = Math.max(0, g.b.size[i] / 2 - Math.abs(dot(h, d))), t = Math.max(-m, Math.min(m, x)) - x; for (const j of [0, 1, 2] as const) to[j] += d[j] * t; }
    const blocks = [...cut, ...w.bodyIds.filter(id => id !== p.holding && !s.bodies[id]!.broken).map(id => bodyBox(w, s, id))], deep = Math.abs(dot(h, g.b.out));
    let spot: V3 | null = null;
    for (let i = 0; i <= 8 && !spot; i++) { const c = add(to, g.b.out, (deep * i) / 8); if (!blocks.some(b => overlaps(boxAt(c, h), b, 1e-4))) spot = c; }
    if (!spot) {
      const z = dot(add(p.pos, g.a.at, -1), g.a.out), v = dot(p.vel, g.a.out);
      p.pos = add(p.pos, g.a.out, -z + 1e-3); p.vel = add(p.vel, g.a.out, -v);
      ev.push({ t: 'refused', why: 'no-room', id: g.b.surface.id });
      return;
    }
    const cp = Math.cos(p.pitch), look: V3 = [-Math.sin(p.yaw) * cp, Math.sin(p.pitch) * p.grav, -Math.cos(p.yaw) * cp], sn = Math.sin(p.pitch), up: V3 = [Math.sin(p.yaw) * sn, cp * p.grav, Math.cos(p.yaw) * sn];
    const f = mapDir(g, look), u = mapDir(g, up);
    p.pos = spot; p.vel = capped(mapDir(g, p.vel), g.k); p.scale = k; if (g.flip) p.grav = (p.grav * -1) as 1 | -1;
    // Looking straight up or down leaves no heading; then the top of the head says where you face.
    const flat = Math.hypot(f[0], f[2]), h2 = flat > 0.25 ? f : f[1] * p.grav > 0 ? (u.map(n => -n) as V3) : u;
    p.yaw = Math.atan2(-h2[0], -h2[2]); p.pitch = Math.max(-1.5, Math.min(1.5, Math.asin(Math.max(-1, Math.min(1, f[1] * p.grav)))));
    p.grounded = false;
    if (p.holding) this.carry(p.holding, g);
    ev.push({ t: 'passed', who: 'player', sign: g.a.sign, from: g.a.which, scale: g.k, flipped: g.flip });
  }
  private carry(id: string, g: Gate): void { const b = this.s.bodies[id]!; b.scale *= g.k; if (g.flip) b.grav = (b.grav * -1) as 1 | -1; b.rot = composeDir(b.rot, d => mapDir(g, d)); }
  /** At full speed something small can be all the way through within one tick, so one step of depth still counts. */
  private crossed(who: string, box: Box, c: V3, v: V3): Gate | null {
    for (const g of this.gates) {
      const q = add(c, g.a.at, -1), [front] = ends(box, g.a, g.a.out);
      if (dot(q, g.a.out) < 0 && front > -1e-6 - Math.max(0, -dot(v, g.a.out)) * TICK && Math.abs(dot(q, g.a.right)) < g.a.size[0] / 2 && Math.abs(dot(q, g.a.up)) < g.a.size[1] / 2 && this.may(who, g)) return g;
    }
    return null;
  }
}

const mid = (b: Box): V3 => [(b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2, (b.min[2] + b.max[2]) / 2];
const half = (b: Box): V3 => [(b.max[0] - b.min[0]) / 2, (b.max[1] - b.min[1]) / 2, (b.max[2] - b.min[2]) / 2];
/** The farthest and nearest reach of a box along a direction from the mouth. */
const ends = (b: Box, m: Mouth, d: V3): [number, number] => { const c = dot(add(mid(b), m.at, -1), d), h = Math.abs(dot(half(b), d)); return [c + h, c - h]; };
const capped = (v: V3, k: number): V3 => { const l = Math.hypot(...v) * k, m = l > 30 ? 30 / l : 1; return [v[0] * k * m, v[1] * k * m, v[2] * k * m]; };
