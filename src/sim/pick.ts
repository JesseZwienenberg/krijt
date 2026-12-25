import type { Dir, Pick, Surface, Target, V3, WorldState } from '../contracts';
import { add, axisOf, boxAt, cross, DIRS, dot, rayBox } from './geom';
import { bodyBox, bodyScale } from './laws';
import { localFace, turn, unturn } from './rot';
import { signAt } from './commands';
import { doorways, gate, mapDir, mapPoint } from './doors';
import { statics, type World } from './world';

/** The axes of a face as seen from the front: +v is up where that makes sense, and u = v × normal. */
export const faceUp = (face: Dir): Dir => (axisOf(face) === 1 ? '-z' : '+y');

export function targetFrame(w: World, s: WorldState, t: Target): { at: V3; normal: V3; up: V3; right: V3; scale: number } {
  if (t.on === 'surface') {
    const f = w.surface[t.id]!, normal = DIRS[f.normal], up = DIRS[f.up], right = cross(up, normal);
    return { at: add(add(f.at, right, t.u), up, t.v), normal, up, right, scale: 1 };
  }
  const b = s.bodies[t.id]!, k = bodyScale(s, t.id), size = w.body[t.id]!.size, n = DIRS[t.face], up0 = DIRS[faceUp(t.face)], r0 = cross(up0, n);
  const local = add(add(n.map((c, i) => (c * size[i]!) / 2) as V3, r0, t.u), up0, t.v);
  return { at: add(b.pos, turn(b.rot, local), k), normal: turn(b.rot, n), up: turn(b.rot, up0), right: turn(b.rot, r0), scale: k };
}

/** Half width and height of the page a target is on. */
export function pageSize(w: World, t: Target): [number, number] {
  if (t.on === 'surface') { const f: Surface = w.surface[t.id]!; return [f.size[0] / 2, f.size[1] / 2]; }
  const s = w.body[t.id]!.size, r = cross(DIRS[faceUp(t.face)], DIRS[t.face]), u = DIRS[faceUp(t.face)];
  return [Math.abs(dot(r, s)) / 2, Math.abs(dot(u, s)) / 2];
}

/** What a tap along this ray means. */
export function pick(w: World, s: WorldState, o: V3, d: V3, reach = 60, through = 0): Pick {
  let near = reach, hit: { kind: 'solid' } | { kind: 'body'; id: string; face: Dir } | { kind: 'board' } | { kind: 'cat' } | null = null;
  for (const b of statics(w, s, w.opaque)) { const r = rayBox(o, d, b); if (r && r.t < near) { near = r.t; hit = { kind: 'solid' }; } }
  for (const id of w.bodyIds) {
    if (s.bodies[id]!.broken) continue;
    const r = rayBox(o, d, bodyBox(w, s, id));
    if (r && r.t < near) { near = r.t; hit = { kind: 'body', id, face: r.face }; }
  }
  const bd = w.level.board, n = DIRS[bd.normal], bu: V3 = [0, 1, 0], br = cross(bu, n), k = dot(n, d);
  if (k < -1e-6) {
    const t = dot(add(bd.at, o, -1), n) / k, q = add(add(o, d, t), bd.at, -1);
    if (t > 0 && t < near + 0.15 && Math.abs(dot(q, br)) < bd.size[0] / 2 && Math.abs(q[1]) < bd.size[1] / 2) return { kind: 'board', at: add(o, d, t), dist: t };
  }
  for (const leaf of w.level.notes ?? []) {
    const m = DIRS[leaf.normal], z = dot(m, d); if (z > -1e-6) continue;
    const t = dot(add(leaf.at, o, -1), m) / z, q = add(add(o, d, t), leaf.at, -1), up = DIRS[faceUp(leaf.normal)];
    // A little more than the drawing itself: it is small, and a finger is not.
    if (t > 0 && t < near + 0.05 && Math.abs(dot(q, cross(up, m))) < leaf.size[0] / 2 + 0.1 && Math.abs(dot(q, up)) < leaf.size[1] / 2 + 0.1) return { kind: 'note', note: leaf.note, at: add(o, d, t), dist: t };
  }
  const cat = w.level.cat;
  if (cat) { const r = rayBox(o, d, boxAt(add(cat.at, [0, cat.ceiling ? -0.3 : 0.3, 0]), [0.3, 0.3, 0.3])); if (r && r.t < near) return { kind: 'cat', at: add(o, d, r.t), dist: r.t }; }
  if (!hit) return null;
  // An open doorway: the ray goes on from the other side. A tap on the sign that hangs in it still means the sign.
  if (hit.kind === 'solid') for (const [m, n] of doorways(w, s)) for (const [a, b] of [[m, n], [n, m]] as const) {
    const z = dot(a.out, d); if (z > -1e-6) continue;
    const t = dot(add(a.at, o, -1), a.out) / z, q = add(add(o, d, t), a.at, -1);
    if (Math.abs(t - near) > 0.02 || Math.abs(dot(q, a.right)) > a.size[0] / 2 || Math.abs(dot(q, a.up)) > a.size[1] / 2) continue;
    const p = add(add(o, d, t), a.surface.at, -1), here: Target = { on: 'surface', id: a.surface.id, u: dot(p, a.right), v: dot(p, a.up) }, sign = signAt(s, here, 0.3);
    if (sign || through >= 3) break;
    const g = gate(a, b), e = mapDir(g, d), r = pick(w, s, add(mapPoint(g, add(o, d, t)), e, 1e-3), e, reach, through + 1);
    // Nothing to write on behind it: then the tap means the paper around the mouth, if another sign can go there.
    if ((!r || r.kind === 'blocked') && w.level.signs.some(k => k !== 'equals')) break;
    return r && { ...r, dist: r.dist + t };
  }
  const at = add(o, d, near);
  let target: Target | null = null;
  if (hit.kind === 'body') {
    const def = w.body[hit.id]!, b = s.bodies[hit.id]!, face = localFace(b.rot, hit.face);
    if (def.writable && (def.writable === true ? axisOf(face) !== 1 : def.writable.includes(face))) {
      const up = DIRS[faceUp(face)], right = cross(up, DIRS[face]), q = unturn(b.rot, add(at, b.pos, -1)), sc = bodyScale(s, hit.id);
      target = { on: 'body', id: hit.id, face, u: dot(q, right) / sc, v: dot(q, up) / sc };
    }
  } else {
    for (const f of w.level.surfaces) {
      const m = DIRS[f.normal];
      if (dot(m, d) >= 0 || Math.abs(dot(add(at, f.at, -1), m)) > 0.02) continue;
      const q = add(at, f.at, -1), u = dot(q, cross(DIRS[f.up], m)), v = dot(q, DIRS[f.up]);
      if (Math.abs(u) <= f.size[0] / 2 + 0.1 && Math.abs(v) <= f.size[1] / 2 + 0.1) { target = { on: 'surface', id: f.id, u, v }; break; }
    }
  }
  if (!target) return { kind: 'blocked', at, dist: near };
  const fr = targetFrame(w, s, target), g = signAt(s, target, Math.max(0.42, 0.055 * near)); // Far away a finger is wider than a sign.
  return { kind: 'target', target, at, normal: fr.normal, up: fr.up, dist: near, sign: g?.sign ?? null, which: g?.which ?? 0, through };
}
