import type { SignKind } from '../contracts';

export type Point = readonly [number, number, ...number[]];
export interface Reading {
  kind: SignKind | null;
  /** True when one more stroke could still turn it into something else, so it is worth a short wait. */
  open: boolean;
}

interface Shape { len: number; size: number; straight: number; angle: number; a: Point; b: Point; mid: [number, number]; pts: Point[]; selfCross: boolean }

const seg = (p: Point, q: Point, r: Point, s: Point): boolean => {
  const o = (a: Point, b: Point, c: Point): number => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  return o(p, q, r) * o(p, q, s) < 0 && o(r, s, p) * o(r, s, q) < 0;
};

function shape(raw: readonly Point[]): Shape {
  // Evenly spaced points, so that slow and fast fingers look the same.
  const xs = raw.map(p => p[0]), ys = raw.map(p => p[1]), size = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)), gap = Math.max(size / 24, 1e-6);
  const pts: Point[] = [raw[0]!];
  for (const p of raw) if (Math.hypot(p[0] - pts[pts.length - 1]![0], p[1] - pts[pts.length - 1]![1]) >= gap) pts.push(p);
  // Little hooks at both ends are the finger landing and leaving.
  const cut = pts.length > 12 ? 1 : 0, q = pts.slice(cut, pts.length - cut), a = q[0]!, b = q[q.length - 1]!;
  let len = 0, selfCross = false;
  for (let i = 1; i < q.length; i++) {
    len += Math.hypot(q[i]![0] - q[i - 1]![0], q[i]![1] - q[i - 1]![1]);
    for (let j = 1; j < i - 2; j++) if (seg(q[i - 1]!, q[i]!, q[j - 1]!, q[j]!)) selfCross = true;
  }
  let angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
  if (angle > Math.PI / 2) angle -= Math.PI; if (angle <= -Math.PI / 2) angle += Math.PI;
  return { len, size, straight: len > 0 ? Math.hypot(b[0] - a[0], b[1] - a[1]) / len : 1, angle, a, b, mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], pts: q, selfCross };
}

const between = (a: number, b: number): number => { const d = Math.abs(a - b) % Math.PI; return Math.min(d, Math.PI - d); };
const crosses = (s: Shape, t: Shape): boolean => {
  for (let i = 1; i < s.pts.length; i++) for (let j = 1; j < t.pts.length; j++) if (seg(s.pts[i - 1]!, s.pts[i]!, t.pts[j - 1]!, t.pts[j]!)) return true;
  // Almost touching counts too.
  const reach = 0.28 * Math.min(s.size, t.size);
  return Math.hypot(s.mid[0] - t.mid[0], s.mid[1] - t.mid[1]) < reach && between(s.angle, t.angle) > 0.6;
};

/** Reads a messy drawing. y may point up or down; the size and the place do not matter. */
export function recognize(strokes: readonly (readonly Point[])[]): Reading {
  const all = strokes.filter(s => s.length > 0).map(shape), big = Math.max(0, ...all.map(s => s.size));
  // Dots and specks are accidents.
  const s = all.filter(x => x.size > big * 0.22 && x.size > 1e-6);
  if (!s.length) return { kind: null, open: true };
  const line = (x: Shape): boolean => x.straight > 0.86;
  if (s.length === 1) {
    const x = s[0]!;
    if (line(x)) return Math.abs(x.angle) < 0.96 ? { kind: 'minus', open: true } : { kind: null, open: true };
    if (x.selfCross || x.straight < 0.8) return x.size > 0 && x.len > x.size * 1.12 ? { kind: 'double', open: true } : { kind: null, open: true };
    return Math.abs(x.angle) < 0.7 ? { kind: 'minus', open: true } : { kind: null, open: true };
  }
  if (s.length === 2) {
    const [x, y] = s as [Shape, Shape];
    if (crosses(x, y) && between(x.angle, y.angle) > 0.45) return { kind: 'double', open: true };
    if (x.straight > 0.78 && y.straight > 0.78) {
      if (between(x.angle, y.angle) < 0.62 && Math.abs(x.angle) < 0.96 && Math.min(x.size, y.size) > 0.3 * Math.max(x.size, y.size)) return { kind: 'equals', open: false };
      return between(x.angle, y.angle) > 0.62 ? { kind: 'double', open: true } : { kind: null, open: true };
    }
    return { kind: 'double', open: true };
  }
  for (let i = 0; i < s.length; i++) for (let j = 0; j < i; j++) if (crosses(s[i]!, s[j]!)) return { kind: 'double', open: s.length < 4 };
  if (s.some(x => !line(x))) return { kind: 'double', open: s.length < 4 };
  // Three flat lines: somebody went over an = twice.
  return s.every(x => Math.abs(x.angle) < 0.8) ? { kind: 'equals', open: false } : { kind: null, open: false };
}

/**
 * Whether this can be the second half of an =: one to four roughly level strokes, and several have to lie above each other.
 * Stricter than `recognize`, because someone who does not see that a page is open swipes to look around.
 */
export function secondHalf(strokes: readonly (readonly Point[])[]): boolean {
  const all = strokes.filter(s => s.length > 0).map(shape), big = Math.max(0, ...all.map(s => s.size)), s = all.filter(x => x.size > big * 0.22 && x.size > 1e-6);
  if (!s.length || s.length > 4) return false;
  if (s.length === 1) {
    // A shaky hand is long but stays near its line; an arc bows away from it.
    const { a, b, pts, straight, angle } = s[0]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, bow = Math.max(...pts.map(p => Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / l)) / l;
    return straight > 0.82 && bow < 0.17 && Math.abs(angle) < 0.48;
  }
  const ends = (x: Shape): [number, number] => [Math.min(x.a[0], x.b[0]), Math.max(x.a[0], x.b[0])];
  return s.every(x => x.straight > 0.84 && Math.abs(x.angle) < 0.7 && x.size > 0.28 * big) && s.every((x, i) => s.slice(i + 1).every(y => {
    const [a, b] = ends(x), [c, d] = ends(y); return !crosses(x, y) && between(x.angle, y.angle) < 0.5 && Math.min(b, d) - Math.max(a, c) > 0.35 * Math.min(b - a, d - c);
  }));
}

/**
 * Makes a pair out of one stroke, in the same hand: while an = waits for its other half and there is no chalk
 * for anything else, a single stroke can only have been meant as the second =.
 */
export function pairUp<P extends Point>(stroke: readonly P[]): P[][] {
  const ys = stroke.map(p => p[1]), xs = stroke.map(p => p[0]), gap = Math.max(0.12, 0.32 * (Math.max(...xs) - Math.min(...xs))) / 2, tall = Math.max(...ys) - Math.min(...ys);
  const move = (d: number, bend: number): P[] => stroke.map((p, i) => [p[0] + bend * 0.4, p[1] + d + bend * Math.sin((i / Math.max(1, stroke.length - 1)) * Math.PI), ...p.slice(2)] as unknown as P);
  return [move(gap + tall * 0.1, 0), move(-gap - tall * 0.1, 0.012)];
}
