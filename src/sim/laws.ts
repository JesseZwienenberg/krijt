import { MOUTH, PLAYER, type BodyDef, type BodyState, type SignKind, type SignState, type Surface, type Target, type V3, type WorldState } from '../contracts';
import { boxAt, cross, DIRS, type Box } from './geom';
import { turn } from './rot';
import type { World } from './world';

/** What the signs mean. One rule per sign: everything else in the simulation asks these functions. */

export const isOn = (t: Target | null, on: Target['on'], id: string): boolean => !!t && t.on === on && t.id === id;
export const has = (s: WorldState, kind: SignKind, on: Target['on'], id: string): SignState | undefined =>
  s.signs.find(g => g.kind === kind && (isOn(g.a, on, id) || isOn(g.b, on, id)));

export const bodyScale = (s: WorldState, id: string): number => s.bodies[id]!.scale * (has(s, 'double', 'body', id) ? 2 : 1);
/** 1 falls down, −1 falls up. */
export const bodyGrav = (s: WorldState, id: string): 1 | -1 => (s.bodies[id]!.grav * (has(s, 'minus', 'body', id) ? -1 : 1)) as 1 | -1;
export const bodyMass = (w: World, s: WorldState, id: string): number => w.body[id]!.mass * bodyScale(s, id) ** 3;
export const bodyHalf = (def: BodyDef, b: BodyState, scale: number): V3 => turn(b.rot, def.size).map(n => (Math.abs(n) * scale) / 2) as V3;
export const bodyBox = (w: World, s: WorldState, id: string): Box => boxAt(s.bodies[id]!.pos, bodyHalf(w.body[id]!, s.bodies[id]!, bodyScale(s, id)));

export const playerHalf = (scale: number): V3 => [(PLAYER.width / 2) * scale, (PLAYER.height / 2) * scale, (PLAYER.width / 2) * scale];
export const playerBox = (s: WorldState): Box => boxAt(s.player.pos, playerHalf(s.player.scale));
export const strength = (scale: number): number => scale ** 3;

export const chalkUsed = (s: WorldState): number => s.signs.reduce((n, g) => n + (g.by === 'player' ? 1 : 0), 0);

/** The pairs of bodies joined by a complete =. */
export const links = (s: WorldState): [string, string][] =>
  s.signs.flatMap(g => (g.kind === 'equals' && g.a.on === 'body' && g.b?.on === 'body' ? [[g.a.id, g.b.id] as [string, string]] : []));

/** What you lift or push when you take hold of this: everything joined to it by = comes along. */
export function joined(s: WorldState, id: string): string[] {
  const out = [id], all = links(s);
  for (const x of out) for (const [a, b] of all) { const o = a === x ? b : b === x ? a : null; if (o && !out.includes(o)) out.push(o); }
  return out;
}
export const joinedMass = (w: World, s: WorldState, id: string): number => joined(s, id).reduce((n, i) => n + bodyMass(w, s, i), 0);

/** A doorway mouth: a frame whose x is right, y is up and z is out of the surface, as seen from the front. */
export interface Mouth { surface: Surface; sign: number; which: 0 | 1; at: V3; right: V3; up: V3; out: V3; size: [number, number]; scale: 1 | 2; minus: boolean }

export function mouthOn(s: WorldState, surface: Surface, t: Target, sign: number, which: 0 | 1): Mouth {
  const scale = has(s, 'double', 'surface', surface.id) ? 2 : 1;
  const out = DIRS[surface.normal], up = DIRS[surface.up], right = cross(up, out);
  const size: [number, number] = [MOUTH[0] * scale, MOUTH[1] * scale];
  const [u, v] = fitMouth(surface, size, t.u, t.v);
  const at = surface.at.map((n, i) => n + right[i]! * u + up[i]! * v) as V3;
  return { surface, sign, which, at, right, up, out, size, scale, minus: !!has(s, 'minus', 'surface', surface.id) };
}

/** Keeps the mouth on its paper, and snaps it to the bottom or top edge when it is close: a doorway you can walk through. */
export function fitMouth(f: Surface, size: [number, number], u: number, v: number): [number, number] {
  const mu = Math.max(0, (f.size[0] - size[0]) / 2), mv = Math.max(0, (f.size[1] - size[1]) / 2);
  let y = Math.max(-mv, Math.min(mv, v));
  if (f.normal[1] !== 'y') { if (y + mv < 0.8) y = -mv; else if (mv - y < 0.8) y = mv; }
  return [Math.max(-mu, Math.min(mu, u)), y];
}
