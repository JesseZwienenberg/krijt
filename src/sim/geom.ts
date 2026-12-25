import type { Dir, V3 } from '../contracts';

export interface Box { min: V3; max: V3 }

export const boxAt = (c: V3, h: V3): Box => ({ min: [c[0] - h[0], c[1] - h[1], c[2] - h[2]], max: [c[0] + h[0], c[1] + h[1], c[2] + h[2]] });
export const EPS = 1e-6;
/** Overlap with a tolerance: boxes that only touch do not overlap. */
export const overlaps = (a: Box, b: Box, e = 1e-5): boolean =>
  a.min[0] < b.max[0] - e && a.max[0] > b.min[0] + e && a.min[1] < b.max[1] - e && a.max[1] > b.min[1] + e && a.min[2] < b.max[2] - e && a.max[2] > b.min[2] + e;
export const overlapsOn = (a: Box, b: Box, axis: 0 | 1 | 2, e = 1e-5): boolean => a.min[axis] < b.max[axis] - e && a.max[axis] > b.min[axis] + e;

/** How far `a` may move along `axis` (signed) before it touches one of `others`. Others already overlapping are ignored. */
export function sweep(a: Box, axis: 0 | 1 | 2, d: number, others: readonly Box[]): number {
  if (d === 0) return 0;
  const p = ((axis + 1) % 3) as 0 | 1 | 2, q = ((axis + 2) % 3) as 0 | 1 | 2;
  let m = d;
  for (const b of others) {
    if (!overlapsOn(a, b, p) || !overlapsOn(a, b, q)) continue;
    if (d > 0) { const gap = b.min[axis] - a.max[axis]; if (gap >= -1e-4 && gap < m) m = Math.max(0, gap); }
    else { const gap = b.max[axis] - a.min[axis]; if (gap <= 1e-4 && gap > m) m = Math.min(0, gap); }
  }
  return m;
}

export const DIRS: Record<Dir, V3> = { '+x': [1, 0, 0], '-x': [-1, 0, 0], '+y': [0, 1, 0], '-y': [0, -1, 0], '+z': [0, 0, 1], '-z': [0, 0, -1] };
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const axisOf = (d: Dir): 0 | 1 | 2 => (d[1] === 'x' ? 0 : d[1] === 'y' ? 1 : 2);
export const signOf = (d: Dir): 1 | -1 => (d[0] === '+' ? 1 : -1);
export const dirOf = (v: V3): Dir => {
  const a = v.map(Math.abs), i = a[0]! >= a[1]! && a[0]! >= a[2]! ? 0 : a[1]! >= a[2]! ? 1 : 2;
  return `${v[i]! >= 0 ? '+' : '-'}${'xyz'[i]}` as Dir;
};

/** Entry distance of a ray into a box, or null. */
export function rayBox(o: V3, d: V3, b: Box): { t: number; face: Dir } | null {
  let t0 = -Infinity, t1 = Infinity, face: Dir = '+x';
  for (let i = 0; i < 3; i++) {
    const oi = o[i]!, di = d[i]!, lo = b.min[i]!, hi = b.max[i]!;
    if (Math.abs(di) < 1e-12) { if (oi < lo || oi > hi) return null; continue; }
    const a = ((di > 0 ? lo : hi) - oi) / di, c = ((di > 0 ? hi : lo) - oi) / di;
    if (a > t0) { t0 = a; face = `${di > 0 ? '-' : '+'}${'xyz'[i]}` as Dir; }
    if (c < t1) t1 = c;
  }
  return t0 <= t1 && t0 >= 0 ? { t: t0, face } : null;
}
