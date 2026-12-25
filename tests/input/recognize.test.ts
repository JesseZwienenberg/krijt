import { describe, expect, it } from 'vitest';
import type { SignKind } from '../../src/contracts';
import { pairUp, recognize, type Point } from '../../src/input/recognize';
import { neat } from '../../src/render/handwriting';

/** A hand that is never quite steady: turns, stretches, shakes, hooks at the ends, and any size. */
function messy(strokes: number[][][], seed: number): Point[][] {
  let s = seed * 48271 + 11; const r = (a: number): number => { s = (s * 16807) % 2147483647; return (s / 2147483647 - 0.5) * 2 * a; };
  const turn = r(0.26), sx = 1 + r(0.35), sy = 1 + r(0.3), size = 40 * 2 ** (r(1) + 1), skew = r(0.2), reverse = r(1) > 0;
  const out = strokes.map(st => {
    const own = r(0.09), dx = r(0.06), dy = r(0.05), pts: Point[] = [];
    for (let i = 1; i < st.length; i++) for (let k = 0; k <= 9; k++) {
      const t = k / 10, x0 = st[i - 1]![0]! + (st[i]![0]! - st[i - 1]![0]!) * t + dx, y0 = st[i - 1]![1]! + (st[i]![1]! - st[i - 1]![1]!) * t + dy, a = turn + own;
      const x = (x0 + skew * y0) * sx, y = y0 * sy;
      pts.push([(x * Math.cos(a) - y * Math.sin(a) + r(0.014)) * size, (x * Math.sin(a) + y * Math.cos(a) + r(0.014)) * size]);
    }
    const [hx, hy] = pts[pts.length - 1]!; pts.push([hx + r(0.03) * size, hy + r(0.05) * size]);
    return reverse && st.length === 2 ? pts.reverse() : pts;
  });
  return out;
}
const cross = [[[-0.4, 0.4], [0.4, -0.4]], [[0.4, 0.4], [-0.4, -0.4]]], two = [[-0.35, 0.3], [-0.2, 0.52], [0.05, 0.58], [0.3, 0.42], [0.24, 0.12], [-0.05, -0.2], [-0.38, -0.5], [0, -0.5], [0.42, -0.47]];
const SHAPES: [string, SignKind, number[][][]][] = [
  ['a stroke', 'minus', [[[-0.5, 0], [0.5, 0]]]],
  ['a curved stroke', 'minus', [[[-0.5, 0], [-0.2, 0.09], [0.2, 0.09], [0.5, 0]]]],
  ['two strokes', 'equals', [[[-0.5, 0.18], [0.5, 0.18]], [[-0.5, -0.18], [0.5, -0.18]]]],
  ['two uneven strokes', 'equals', [[[-0.5, 0.2], [0.5, 0.16]], [[-0.3, -0.18], [0.32, -0.2]]]],
  ['a cross', 'double', cross],
  ['a 2', 'double', [two]],
  ['a cross and a 2', 'double', [...cross.map(s => s.map(([x, y]) => [x! * 0.7 - 0.7, y! * 0.7])), two.map(([x, y]) => [x! + 0.5, y!])]],
];

describe.each(SHAPES)('%s', (_, kind, strokes) => {
  it(`is read as ${kind} in at least 97 of 100 messy hands`, () => {
    let ok = 0; const wrong: number[] = [];
    for (let i = 1; i <= 100; i++) if (recognize(messy(strokes, i)).kind === kind) ok++; else wrong.push(i);
    expect(ok, `wrong: ${wrong.join()}`).toBeGreaterThanOrEqual(97);
  });
});
it('waits for a second stroke after the first, and not after an =', () => {
  expect(recognize([[[0, 0], [1, 0]]]).open).toBe(true);
  expect(recognize([[[0, 0], [1, 0]], [[0, 0.4], [1, 0.4]]]).open).toBe(false);
});
it('ignores specks', () => { expect(recognize([[[0, 0], [1, 0.02]], [[0.5, 0.3], [0.51, 0.31]]]).kind).toBe('minus'); });
it('does not guess at a scribble of nothing', () => { expect(recognize([]).kind).toBeNull(); expect(recognize([[[3, 3]]]).kind).toBeNull(); });
it('reads its own button handwriting', () => { for (const k of ['minus', 'equals', 'double'] as const) expect(recognize(neat(k)).kind).toBe(k); });
it('turns one stroke into an = that reads as one, at any slant', () => { for (const slope of [-0.3, 0, 0.4]) expect(recognize(pairUp(Array.from({ length: 20 }, (_, i): Point => [i / 20, (slope * i) / 20, 0.5]))).kind).toBe('equals'); });
