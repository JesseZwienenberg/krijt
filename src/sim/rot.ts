import type { Dir, V3 } from '../contracts';
import { cross, dirOf, DIRS } from './geom';

/** The 24 rotations that keep a box upright on the axes, as images of +x, +y and +z. ROT[0] is no rotation. */
export type Rot = readonly [V3, V3, V3];
export const ROT: readonly Rot[] = (() => {
  const out: Rot[] = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]]];
  const all = Object.values(DIRS);
  for (const x of all) for (const y of all) {
    const z = cross(x, y);
    if (z[0] === 0 && z[1] === 0 && z[2] === 0) continue;
    if (x[0] === 1 && y[1] === 1) continue;
    out.push([x, y, z.map(n => n + 0) as V3]);
  }
  return out;
})();

export const turn = (r: number, v: V3): V3 => {
  const [x, y, z] = ROT[r]!;
  return [x[0] * v[0] + y[0] * v[1] + z[0] * v[2], x[1] * v[0] + y[1] * v[1] + z[1] * v[2], x[2] * v[0] + y[2] * v[1] + z[2] * v[2]];
};
/** Applies the inverse rotation. */
export const unturn = (r: number, v: V3): V3 => ROT[r]!.map(a => a[0] * v[0] + a[1] * v[1] + a[2] * v[2]) as V3;
/** World face to the object's own face. */
export const localFace = (r: number, d: Dir): Dir => dirOf(unturn(r, DIRS[d]));
export const worldFace = (r: number, d: Dir): Dir => dirOf(turn(r, DIRS[d]));
/** Rotation r, followed by a turn given as a function on directions. */
export const composeDir = (r: number, f: (d: V3) => V3): number => {
  const m = ROT[r]!.map(c => f(c));
  return ROT.findIndex(q => q.every((c, i) => c.every((n, j) => Math.abs(n - m[i]![j]!) < 1e-6)));
};
/** First rotate by a, then by b. */
export const compose = (a: number, b: number): number => {
  const m = ROT[a]!.map(c => turn(b, c));
  return ROT.findIndex(r => r.every((c, i) => c.every((n, j) => Math.abs(n - m[i]![j]!) < 1e-9)));
};
