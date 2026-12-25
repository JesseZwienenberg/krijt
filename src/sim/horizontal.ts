import { PLAYER, type SimEvent, type WorldState } from '../contracts';
import { overlaps, sweep, type Box } from './geom';
import { bodyBox, bodyMass, links, playerBox, strength } from './laws';
import type { World } from './world';
import type { Space } from './doors';

const toward = (v: number, to: number, d: number): number => (v < to ? Math.min(to, v + d) : Math.max(to, v - d));
const shift = (b: Box, axis: 0 | 1 | 2, d: number): Box => { const r: Box = { min: [...b.min], max: [...b.max] }; r.min[axis] += d; r.max[axis] += d; return r; };

/** The bodies that have to move along when `id` is pushed, or null when something cannot be moved. */
function train(w: World, s: WorldState, id: string, axis: 0 | 2, d: number, out: Set<string>): boolean {
  if (out.has(id)) return true;
  const def = w.body[id]!;
  if (def.rail || def.fixedXZ || def.strappedTo || id === s.player.holding) return false;
  out.add(id);
  for (const [a, b] of links(s)) if ((a === id && !train(w, s, b, axis, d, out)) || (b === id && !train(w, s, a, axis, d, out))) return false;
  const next = shift(bodyBox(w, s, id), axis, d);
  for (const o of w.bodyIds) if (!out.has(o) && !s.bodies[o]!.broken && o !== s.player.holding && overlaps(next, bodyBox(w, s, o)) && !train(w, s, o, axis, d, out)) return false;
  return true;
}

function moveTrain(w: World, s: WorldState, ids: Set<string>, axis: 0 | 2, d: number, sp: Space): number {
  let got = d;
  const free = w.bodyIds.filter(o => !ids.has(o) && !s.bodies[o]!.broken && o !== s.player.holding).map(o => ({ id: o, box: bodyBox(w, s, o) }));
  for (const id of ids) got = sp.move(id, bodyBox(w, s, id), axis, got, sp.gates.length ? free : []);
  // What stands on top rides along as far as it can.
  const riders = new Set<string>();
  for (const id of ids) for (const o of w.bodyIds) {
    if (ids.has(o) || riders.has(o) || s.bodies[o]!.broken || o === s.player.holding || w.body[o]!.rail) continue;
    const a = bodyBox(w, s, id), b = bodyBox(w, s, o);
    if (Math.abs(b.min[1] - a.max[1]) < 1e-3 && overlaps(shift(b, 1, -0.01), a)) riders.add(o);
  }
  for (const id of ids) s.bodies[id]!.pos[axis] += got;
  for (const id of riders) s.bodies[id]!.pos[axis] += sp.move(id, bodyBox(w, s, id), axis, got);
  return got;
}

/** Walking straight at the edge of an opening slides you into it, when it is no more than a shoulder's width aside. */
function round(w: World, s: WorldState, axis: 0 | 2, dir: number, wish: readonly [number, number], sp: Space, dt: number): void {
  const p = s.player, o = axis === 0 ? 2 : 0, along = Math.abs(wish[axis / 2]!), aside = wish[o / 2]!, me = playerBox(s), far = 0.35 * Math.max(1, p.scale), top = PLAYER.walk * p.scale;
  if (along < 0.3 * top || Math.abs(aside) > along * 0.6) return;
  const free = (b: Box, a: 0 | 2, d: number): boolean => sp.move('player', b, a, d) === d && w.bodyIds.every(id => s.bodies[id]!.broken || id === p.holding || sweep(b, a, d, [bodyBox(w, s, id)]) === d);
  for (const side of [1, -1]) {
    if (aside * side < -0.1 * top || !free(me, o, side * far) || !free(shift(me, o, side * far), axis, dir * 0.4 * p.scale)) continue;
    p.pos[o] += side * 0.5 * top * dt; return;
  }
}

export function walk(w: World, s: WorldState, move: [number, number], sp: Space, dt: number, ev: SimEvent[]): void {
  const p = s.player, len = Math.hypot(move[0], move[1]), k = len > 1 ? 1 / len : 1;
  const r = move[0] * k, f = move[1] * k, sin = Math.sin(p.yaw), cos = Math.cos(p.yaw), top = PLAYER.walk * p.scale;
  // Right is forward × up, so it swaps sides when gravity is reversed.
  const wish: [number, number] = [(-sin * f + cos * r * p.grav) * top, (-cos * f - sin * r * p.grav) * top];
  ([0, 2] as const).forEach((axis, i) => {
    const v = p.vel[axis], to = wish[i]!;
    if (p.grounded) p.vel[axis] = toward(v, to, (Math.abs(v) > top * 1.2 ? 18 : 34) * p.scale * dt);
    else if (Math.abs(to) > 1e-6 && !(Math.sign(v) === Math.sign(to) && Math.abs(v) >= Math.abs(to))) p.vel[axis] = toward(v, to, 9 * p.scale * dt);
  });

  for (const axis of [0, 2] as const) {
    const d = p.vel[axis] * dt;
    if (Math.abs(d) < 1e-9) continue;
    const me = playerBox(s), others = w.bodyIds.filter(id => !s.bodies[id]!.broken && id !== p.holding);
    let got = sp.move('player', me, axis, d);
    const wall = got !== d;
    const hit = others.filter(id => sweep(me, axis, got, [bodyBox(w, s, id)]) !== got);
    if (hit.length) {
      const first = sweep(me, axis, got, hit.map(id => bodyBox(w, s, id)));
      const ids = new Set<string>();
      const free = hit.every(id => train(w, s, id, axis, got - first, ids));
      const mass = [...ids].reduce((n, id) => n + bodyMass(w, s, id), 0);
      const can = free && p.grounded && mass <= PLAYER.push * strength(p.scale) + 1e-9;
      const moved = can ? moveTrain(w, s, ids, axis, got - first, sp) : 0;
      if (Math.abs(moved) < 1e-9 && climb(w, s, axis, d, sp)) continue;
      if (Math.hypot(...wish) > 0.3 * top) ev.push({ t: 'pushing', id: hit[0]!, moved: Math.abs(moved) > 1e-9 });
      got = first + moved;
      p.pos[axis] += got;
      if (Math.abs(moved) < 1e-9) p.vel[axis] = 0;
      continue;
    }
    if (wall && climb(w, s, axis, d, sp)) continue;
    if (wall && p.grounded) round(w, s, axis, Math.sign(d), wish, sp, dt);
    p.pos[axis] += got;
    if (wall && !sp.smash(playerBox(s), axis, p.vel[axis], ev)) p.vel[axis] = 0;
  }
}

/** Steps onto a ledge that is low enough. */
function climb(w: World, s: WorldState, axis: 0 | 2, d: number, sp: Space): boolean {
  const p = s.player;
  if (!p.grounded) return false;
  const me = playerBox(s), all = [...sp.walls('player', me, 0.3), ...w.bodyIds.filter(id => !s.bodies[id]!.broken && id !== p.holding).map(id => bodyBox(w, s, id))];
  const ahead = shift(me, axis, d);
  let rise = 0;
  for (const b of all) if (overlaps(ahead, b)) rise = Math.max(rise, p.grav > 0 ? b.max[1] - me.min[1] : me.max[1] - b.min[1]);
  if (rise <= 0 || rise > PLAYER.step * p.scale + 1e-6) return false;
  const up = shift(me, 1, rise * p.grav), there = shift(up, axis, d);
  if (all.some(b => overlaps(up, b) || overlaps(there, b))) return false;
  p.pos[1] += rise * p.grav;
  p.pos[axis] += d;
  return true;
}

/** Thrown and falling bodies keep their sideways speed; lying ones stop quickly. */
export function slide(w: World, s: WorldState, sp: Space, dt: number, ev: SimEvent[]): void {
  for (const id of w.bodyIds) {
    const b = s.bodies[id]!;
    if (b.broken || id === s.player.holding || (b.vel[0] === 0 && b.vel[2] === 0)) continue;
    const me = bodyBox(w, s, id), others = [...sp.walls(id, me, 0.3), playerBox(s), ...w.bodyIds.filter(o => o !== id && !s.bodies[o]!.broken && o !== s.player.holding).map(o => bodyBox(w, s, o))];
    const resting = others.some(o => sweep(me, 1, 0.002, [o]) !== 0.002 || sweep(me, 1, -0.002, [o]) !== -0.002);
    for (const axis of [0, 2] as const) {
      const v = resting ? toward(b.vel[axis], 0, 14 * dt) : b.vel[axis], d = v * dt, ids = new Set<string>();
      b.vel[axis] = v;
      if (d === 0) continue;
      if (!train(w, s, id, axis, 0, ids)) { b.vel[axis] = 0; continue; }
      let got = d;
      for (const i of ids) got = sp.move(i, bodyBox(w, s, i), axis, got, [{ id: 'player', box: playerBox(s) }]);
      for (const i of ids) s.bodies[i]!.pos[axis] += got;
      if (got !== d) { if (sp.smash(bodyBox(w, s, id), axis, v, ev)) continue; if (Math.abs(v) > 1) ev.push({ t: 'landed', who: id, speed: Math.abs(v), at: [...b.pos] }); b.vel[axis] = 0; }
    }
  }
}
