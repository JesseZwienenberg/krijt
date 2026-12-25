import { describe, expect, it } from 'vitest';
import type { BodyLook } from '../../src/contracts';
import { LEVELS } from '../../src/content';
import { drawBody } from '../../src/render/bodies';
import { Drawing } from '../../src/render/draw';
import { drawProp, knownProp, PROP_NAMES } from '../../src/render/props';
import { drawGlass, drawSolids, drawSurfaces } from '../../src/render/room';
import { ROOMS } from '../../tools/gallery/rooms';

/** Triangles on screen: every pen line is two ribbons of 4 and 3 pieces. */
const cost = (d: Drawing): number => d.triangles + d.lines * 14;
const LOOKS: Record<BodyLook, true> = { crate: true, wardrobe: true, table: true, trunk: true, bench: true, cabinet: true, bookcase: true, pan: true, platform: true, stack: true, cage: true, endwall: true };

it.each(Object.keys(LOOKS) as BodyLook[])('%s stays inside its box and is cheap', look => {
  const size: [number, number, number] = look === 'endwall' ? [3.2, 3.6, 0.3] : look === 'wardrobe' ? [1.36, 2.3, 0.9] : [1.4, 1.1, 0.9], d = drawBody({ id: look, look, at: [0, 0, 0], size, mass: 1, writable: true }), box = d.bounds();
  // The chains of a pan reach up; everything else may stick out by the width of a pen.
  for (const i of [0, 1, 2] as const) { expect(box.min[i]).toBeGreaterThan(-size[i] / 2 - 0.09); if (look !== 'pan' || i !== 1) expect(box.max[i]).toBeLessThan(size[i] / 2 + 0.09); }
  expect(cost(d)).toBeLessThan(12000);
});
it.each(PROP_NAMES)('prop %s can be drawn and is cheap', p => { const d = new Drawing(); drawProp(d, { p, at: [1, 0, 2], ry: 0.4 }); expect(d.triangles + d.lines).toBeGreaterThan(0); expect(cost(d)).toBeLessThan(32000); });

describe.each([...LEVELS, ...ROOMS])('$id', l => {
  it('uses only props that exist', () => expect(l.dressing.filter(p => !knownProp(p.p)).map(p => p.p)).toEqual([]));
  it('stays under 200,000 triangles', () => {
    const d = new Drawing(); drawSolids(d, l); drawSurfaces(d, l); let n = cost(drawGlass(d, l)); for (const p of l.dressing) drawProp(d, p); n += cost(d);
    for (const b of l.bodies) n += cost(drawBody(b));
    expect(n).toBeLessThan(170_000); // The rest is for moving parts and pictures.
  });
});
