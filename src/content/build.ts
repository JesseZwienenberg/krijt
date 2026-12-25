import type { Exit, Mechanism, PropDef, Solid, SolidLook, V3 } from '../contracts';

/** Helpers for writing rooms down. All of them return plain level data. */

export const box = (look: SolidLook, min: V3, max: V3, id?: string): Solid => ({ look, min, max, ...(id ? { id } : {}) });

/** A low kerb along the edge of a drop at `z`, on the floor side (towards +z), so that nobody walks off without seeing it. */
export const kerb = (x0: number, x1: number, z: number, y = 0): Solid => box('wood', [x0, y, z], [x1, y + 0.12, z + 0.22]);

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

export const THICK = 0.3;
export const DOOR = { w: 1.2, h: 2.15 } as const;

/** The hole for `wayOut` in a wall along x. */
export const doorHole = (x: number, y = 0, o: { w?: number; h?: number } = {}): Hole => ({ from: x - (o.w ?? DOOR.w) / 2, to: x + (o.w ?? DOOR.w) / 2, y0: y, y1: y + (o.h ?? DOOR.h) });

/**
 * A door in the back wall (at `z`, seen from +z) with a bit of corridor behind it, where the level ends. `sill` lays a
 * wooden sill in a wall that goes on below the door; the hole then starts SILL lower.
 */
export const SILL = 0.08;
export function wayOut(x: number, y: number, z: number, to: string, needs: string[], o: { latch?: boolean; w?: number; h?: number; sill?: boolean } = {}): { solids: Solid[]; door: Mechanism; exit: Exit } {
  const w = (o.w ?? DOOR.w) / 2, h = o.h ?? DOOR.h, top = y + h + 0.35, a = z - THICK, e = z - 2.4;
  return {
    solids: [
      box('floor', [x - w - 0.3, y - 0.3, e - 0.3], [x + w + 0.3, y, a]),
      ...(o.sill ? [box('floor', [x - w, y - SILL, a], [x + w, y, z])] : []),
      box('plaster', [x - w - 0.3, y, e], [x - w, top, a]),
      box('plaster', [x + w, y, e], [x + w + 0.3, top, a]),
      box('plaster', [x - w - 0.3, y, e - 0.3], [x + w + 0.3, top, e]),
      box('ceiling', [x - w - 0.3, top, e - 0.3], [x + w + 0.3, top + 0.2, a]),
    ],
    door: { type: 'door', id: 'door', min: [x - w, y, z - 0.25], max: [x + w, y + h, z - 0.15], needs, swing: 'left', ...(o.latch ? { latch: true } : {}) },
    exit: { id: 'out', min: [x - w, y, e + 0.2], max: [x + w, y + 2.2, e + 1.1], to },
  };
}

/** Steps along z of at most 0.45 m, from `z0` at height `y0` to `z1` at height `y1`, solid down to `bottom`. */
export function stairs(x: [number, number], z0: number, y0: number, z1: number, y1: number, bottom: number, look: SolidLook = 'wood'): Solid[] {
  const n = Math.ceil(Math.abs(y1 - y0) / 0.43), out: Solid[] = [];
  for (let i = 1; i < n; i++) {
    const a = z0 + ((z1 - z0) * (i - 1)) / (n - 1), b = z0 + ((z1 - z0) * i) / (n - 1), y = y0 + ((y1 - y0) * i) / n;
    if (y > bottom + 1e-6) out.push(box(look, [x[0], bottom, Math.min(a, b)], [x[1], y, Math.max(a, b)]));
  }
  return out;
}

/** Tall windows in a side wall: the holes, an invisible pane so that nothing falls out, and the drawing. */
export function windows(side: 1 | -1, x: number, y: number, zs: number[], o: { w?: number; h?: number; radiator?: boolean } = {}): { holes: Hole[]; panes: Solid[]; props: PropDef[] } {
  const w = o.w ?? 1.7, h = o.h ?? 2.8;
  return {
    holes: zs.map(z => ({ from: z - w / 2, to: z + w / 2, y0: y - h / 2, y1: y + h / 2 })),
    panes: zs.map(z => box('none', side > 0 ? [x + 0.12, y - h / 2, z - w / 2] : [x - THICK, y - h / 2, z - w / 2], side > 0 ? [x + THICK, y + h / 2, z + w / 2] : [x - 0.12, y + h / 2, z + w / 2])),
    props: zs.map(z => ({ p: 'window', at: [x, y, z] as V3, ry: (-side * Math.PI) / 2, o: { w, h, radiator: o.radiator ?? false } })),
  };
}

export const prop = (p: string, at: V3, ry = 0, o: Record<string, unknown> = {}, s = 1): PropDef => ({ p, at, ry, o, ...(s === 1 ? {} : { s }) });
/** Which way a prop looks: its front is +z. */
export const EAST = Math.PI / 2, WEST = -Math.PI / 2, SOUTH = 0, NORTH = Math.PI;
