import { PLAYER, SIGNS, type Command, type ContextAction, type Refusal, type SignState, type SimEvent, type Target, type V3, type WorldState } from '../contracts';
import { add, boxAt, dot, overlaps, sweep, type Box } from './geom';
import { bodyBox, bodyHalf, bodyMass, bodyScale, chalkUsed, has, isOn, playerBox, playerHalf, strength } from './laws';
import { statics, type World } from './world';

const sizeOf = (w: World, s: WorldState): Map<string, number> => new Map(w.bodyIds.map(id => [id, bodyScale(s, id)]));

/** Why this sign cannot go there, or null. `ignore` is the sign being moved. */
export function whyNot(w: World, s: WorldState, kind: SignState['kind'], t: Target, ignore?: SignState): Refusal | null {
  const pending = ignore ? undefined : s.signs.find(g => g.kind === kind && SIGNS[kind].targets === 2 && !g.b);
  const other = ignore ? null : pending?.a ?? null;
  if (other) {
    if (other.on !== t.on) return 'mixed-pair';
    if (other.id === t.id) return 'same-target';
  }
  const there = has(s, kind, t.on, t.id);
  if (there && there !== ignore) return 'same-sign';
  if (!ignore && !pending && chalkUsed(s) >= w.level.chalk) return 'no-chalk';
  if (kind === 'equals' && t.on === 'surface' && !pending && !ignore && s.signs.filter(g => g.kind === 'equals' && g.a.on === 'surface').length >= 2) return 'pair-limit';
  return null;
}

/** After a change of signs, puts bodies whose size changed where they fit. False when one does not fit. */
function resize(w: World, s: WorldState, before: Map<string, number>): boolean {
  const solid = statics(w, s);
  for (const id of w.bodyIds) {
    const b = s.bodies[id]!, now = bodyScale(s, id), was = before.get(id)!;
    if (now === was || b.broken) continue;
    if (now > 4) return false;
    if (id === s.player.holding) continue;
    const def = w.body[id]!, h0 = bodyHalf(def, b, was), h = bodyHalf(def, b, now);
    // It grows from the side it rests on.
    const box0 = boxAt(b.pos, h0), onRoof = solid.some(o => sweep(box0, 1, 0.01, [o]) !== 0.01) && !solid.some(o => sweep(box0, 1, -0.01, [o]) !== -0.01);
    const base: V3 = [b.pos[0], b.pos[1] + (onRoof ? h0[1] - h[1] : h[1] - h0[1]), b.pos[2]];
    if (now < was) { b.pos = base; continue; }
    const blocks: Box[] = [...solid, playerBox(s), ...w.bodyIds.filter(o => o !== id && o !== s.player.holding && !s.bodies[o]!.broken).map(o => bodyBox(w, s, o))];
    const d = h[0] - h0[0], e = h[2] - h0[2], y = h[1] - h0[1];
    const tries: V3[] = [];
    for (const dy of [0, y, -y]) for (const dx of [0, d, -d]) for (const dz of [0, e, -e]) tries.push([dx, dy, dz]);
    tries.sort((p, q) => Math.hypot(...p) - Math.hypot(...q));
    const ok = tries.map(t => add(base, t)).find(c => { const x = boxAt(c, h); return !blocks.some(o => overlaps(x, o, 1e-4)); });
    if (!ok) return false;
    b.pos = ok;
  }
  return true;
}

/** Changes the signs, and undoes the change when something no longer fits. */
function change(w: World, s: WorldState, ev: SimEvent[], id: string, signs: SignState[]): boolean {
  const old = s.signs, before = sizeOf(w, s), pos = w.bodyIds.map(i => [...s.bodies[i]!.pos] as V3);
  s.signs = signs;
  if (resize(w, s, before)) return true;
  s.signs = old;
  w.bodyIds.forEach((i, n) => { s.bodies[i]!.pos = pos[n]!; });
  ev.push({ t: 'refused', why: 'no-room', id });
  return false;
}

export function contextAction(w: World, s: WorldState): ContextAction {
  const p = s.player;
  if (p.holding) return { do: 'drop', id: p.holding };
  const cp = Math.cos(p.pitch), eye = add(p.pos, [0, p.grav * (PLAYER.eye - PLAYER.height / 2) * p.scale, 0]);
  const look: V3 = [-Math.sin(p.yaw) * cp, Math.sin(p.pitch) * p.grav, -Math.cos(p.yaw) * cp];
  let best: ContextAction = null, score = 0.5;
  for (const id of w.bodyIds) {
    const def = w.body[id]!, b = s.bodies[id]!;
    if (b.broken || def.rail || def.fixedXZ || def.strappedTo || bodyMass(w, s, id) > PLAYER.lift * strength(p.scale) + 1e-9) continue;
    const to = add(b.pos, eye, -1), box = bodyBox(w, s, id), me = playerBox(s);
    const gap = Math.hypot(...[0, 2].map(i => Math.max(0, box.min[i]! - me.max[i]!, me.min[i]! - box.max[i]!)));
    const gapY = Math.max(0, box.min[1] - me.max[1], me.min[1] - box.max[1]);
    if (gap > 1.1 * p.scale || gapY > 0.6 * p.scale) continue;
    // Mostly the direction on the floor, so that nobody has to look down at their feet.
    const flat = Math.hypot(to[0], to[2]) || 1, side = -(Math.sin(p.yaw) * to[0] + Math.cos(p.yaw) * to[2]) / flat;
    const c = 0.7 * side + 0.3 * (dot(look, to) / Math.hypot(...to));
    if (c > score) { score = c; best = { do: 'pick', id }; }
  }
  return best;
}

/** Where a carried object is: in front of the chest, closer when there is no room. */
export function carryAt(w: World, s: WorldState, id: string, solid: Box[]): { pos: V3; free: boolean } {
  const p = s.player, h = bodyHalf(w.body[id]!, s.bodies[id]!, bodyScale(s, id)), ph = playerHalf(p.scale);
  const f: V3 = [-Math.sin(p.yaw), 0, -Math.cos(p.yaw)], reach = Math.abs(f[0]) * (ph[0] + h[0]) + Math.abs(f[2]) * (ph[2] + h[2]);
  // Far enough that the boxes do not overlap for any angle.
  const far = Math.min((ph[0] + h[0]) / Math.max(1e-6, Math.abs(f[0])), (ph[2] + h[2]) / Math.max(1e-6, Math.abs(f[2])), reach + 1) + 0.02;
  const blocks = [...solid, ...w.bodyIds.filter(o => o !== id && !s.bodies[o]!.broken).map(o => bodyBox(w, s, o))];
  const y = p.grav * (-0.1 * p.scale);
  for (let k = 0; k <= 8; k++) {
    const d = far * (1 - k / 8), pos = add([p.pos[0], p.pos[1] + y, p.pos[2]], f, d);
    if (!blocks.some(o => overlaps(boxAt(pos, h), o, 1e-4))) return { pos, free: k === 0 };
  }
  return { pos: add(p.pos, f, far * 0.3), free: false };
}

export function command(w: World, s: WorldState, c: Command, ev: SimEvent[]): void {
  switch (c.t) {
    case 'freeze': s.frozen = c.on; return;
    case 'write': {
      const why = whyNot(w, s, c.kind, c.target);
      if (why) { ev.push({ t: 'refused', why, id: c.target.id }); return; }
      const pending = s.signs.find(g => g.kind === c.kind && SIGNS[c.kind].targets === 2 && !g.b);
      if (pending) {
        const done: SignState = { ...pending, b: c.target, ink: [pending.ink[0], c.ink] };
        if (change(w, s, ev, c.target.id, s.signs.map(g => (g === pending ? done : g)))) ev.push({ t: 'wrote', sign: done.id, kind: c.kind, complete: true });
        return;
      }
      const sign: SignState = { id: s.nextSign, kind: c.kind, a: c.target, b: null, ink: [c.ink, 0], by: 'player' };
      if (change(w, s, ev, c.target.id, [...s.signs, sign])) { s.nextSign++; ev.push({ t: 'wrote', sign: sign.id, kind: c.kind, complete: SIGNS[c.kind].targets === 1 }); }
      return;
    }
    case 'erase': {
      const g = s.signs.find(x => x.id === c.sign);
      if (g && change(w, s, ev, g.a.id, s.signs.filter(x => x !== g))) ev.push({ t: 'erased', sign: g.id, kind: g.kind });
      return;
    }
    case 'move': {
      const g = s.signs.find(x => x.id === c.sign);
      if (!g || (c.which === 1 && !g.b)) return;
      if (g.by !== 'player') { ev.push({ t: 'refused', why: 'not-yours' }); return; }
      const other = c.which ? g.a : g.b;
      const why = other && other.on !== c.target.on ? 'mixed-pair' : other && other.id === c.target.id ? 'same-target' : whyNot(w, s, g.kind, c.target, g);
      if (why) { ev.push({ t: 'refused', why, id: c.target.id }); return; }
      const next = { ...g, [c.which ? 'b' : 'a']: c.target };
      if (change(w, s, ev, c.target.id, s.signs.map(x => (x === g ? next : x)))) ev.push({ t: 'moved', sign: g.id });
      return;
    }
    case 'context': {
      const a = contextAction(w, s), p = s.player;
      if (!a) return;
      if (a.do === 'pick') { p.holding = a.id; s.bodies[a.id]!.vel = [0, 0, 0]; ev.push({ t: 'picked', id: a.id }); return; }
      const spot = carryAt(w, s, a.id, statics(w, s)), h = bodyHalf(w.body[a.id]!, s.bodies[a.id]!, bodyScale(s, a.id));
      if (overlaps(boxAt(spot.pos, h), playerBox(s), 1e-4)) { ev.push({ t: 'refused', why: 'no-room', id: a.id }); return; }
      p.holding = null;
      const b = s.bodies[a.id]!;
      b.pos = spot.pos; b.vel = [...p.vel];
      ev.push({ t: 'dropped', id: a.id });
      return;
    }
  }
}

export const signAt = (s: WorldState, t: Target, reach: number): { sign: number; which: 0 | 1 } | null => {
  for (const g of [...s.signs].reverse()) for (const which of [0, 1] as const) {
    const q = which ? g.b : g.a;
    if (!q || !isOn(q, t.on, t.id) || (q.on === 'body' && t.on === 'body' && q.face !== t.face)) continue;
    if (Math.hypot(q.u - t.u, q.v - t.v) < reach) return { sign: g.id, which };
  }
  return null;
};
