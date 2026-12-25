import type { Solid, SolidLook, V3 } from '../contracts';

/** Helpers for writing rooms down. All of them return plain level data. */

export const box = (look: SolidLook, min: V3, max: V3, id?: string): Solid => ({ look, min, max, ...(id ? { id } : {}) });

export interface Hole { from: number; to: number; y0: number; y1: number }

/** A wall along x or z, `thick` metres deep, with rectangular holes for windows and doors. */
export function wall(axis: 'x' | 'z', at: [number, number], from: number, to: number, y0: number, y1: number, holes: Hole[] = [], look: SolidLook = 'wall'): Solid[] {
  const out: Solid[] = [];
  const put = (a: number, b: number, lo: number, hi: number): void => {
    if (b - a < 1e-6 || hi - lo < 1e-6) return;
    out.push(axis === 'x' ? box(look, [a, lo, at[0]], [b, hi, at[1]]) : box(look, [at[0], lo, a], [at[1], hi, b]));
  };
  let p = from;
  for (const h of [...holes].sort((a, b) => a.from - b.from)) {
    put(p, h.from, y0, y1);
    put(h.from, h.to, y0, h.y0);
    put(h.from, h.to, h.y1, y1);
    p = h.to;
  }
  put(p, to, y0, y1);
  return out;
}
