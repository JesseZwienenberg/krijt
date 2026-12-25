import type { LevelData, PropDef } from '../contracts';
import { box, EAST, prop, THICK as T, wall, WEST } from './build';

/**
 * The Front Hall. The same room all through the game, and the finale once the three rooms are done.
 *
 * Mr. Kwast's = joins the front door to the wall across from it, so whoever looks out looks in. Three pieces of furniture
 * hang in line with the door, above a hollow in the floor. Dropped there, they cannot leave it (it is 0.4 deep), so they
 * have to be pushed along the ceiling first: one straight push each, with the beam at x = 0.7 as a guide. They come down
 * as steps of 0.4, 0.8 and 1.2 m before a door at 1.6 m.
 */
const W = 6, H = 8, Z0 = -10, Z1 = 6, DOOR = 1.6, D = 0.8, FX = 0, BEAM = 0.72;
/** How far you can look into the way to the corridor. It has to read as a way, so it has boards, lamps and a door at its end. */
const PASS = 7;
const pieces = [['bookcase', 1.2, 2, -4.4], ['cabinet', 0.8, 1.6, -2.4], ['bench', 0.4, 1.2, -0.4]] as const;
const HOLLOW = { x0: FX - 0.85, x1: FX + 0.85, z0: -5, z1: 0.2 };

// His minuses are on the undersides, where everyone who walks through the hall looks up at them.
const dressing: PropDef[] = [
  prop('lamp', [-W - 1.6, 2.6, -2.4], 0, { drop: 0.4 }), prop('lamp', [-W - 4.8, 2.6, -2.4], 0, { drop: 0.4 }), prop('classdoor', [-W - PASS, 0, -2.4], EAST, { glyph: '', light: true }), prop('lockers', [-W - 1.45, 0, -3.2], 0, { n: 5 }), prop('papers', [-W - 0.4, 0, -2.3], 0, { n: 7, w: 1.3, d: 1, seed: 63 }),
  prop('chandelier', [2.9, H, -4], 0), prop('column', [-5.4, 0, -9.4], 0, { h: H }), prop('column', [5.4, 0, -9.4], 0, { h: H }), prop('column', [5.4, 0, 5.4], 0, { h: H }),
  prop('missingstairs', [0, 0, Z0 + 1.2], 0, { w: 1.4, d: 2.4, h: 1.2 }), prop('coats', [-1.9, 0, Z1], Math.PI), prop('portrait', [-W, 0, 3.4], EAST),
  { ...prop('blot', [2.6, 0.005, 1.4], 0, { r: 0.7 }), rx: -Math.PI / 2 }, { ...prop('blot', [-1.4, 0.005, 3.2], 0, { r: 0.35 }), rx: -Math.PI / 2 }, prop('curl', [5.7, 0, -7.4], WEST, { w: 1.2 }), prop('curl', [-5.7, 0, 5], EAST, { w: 0.9 }),
  prop('sketch', [5.1, 0, -4.6], -0.3, { w: 1.4, h: 2, d: 0.7 }), prop('rubble', [1.5, 0, -9.3], 0.2), prop('blank', [4.6, 5.6, Z0], 0, {}, 1.3), prop('blank', [-W, 6.4, -7.4], 0, {}, 1.1),
  prop('papers', [1.7, 0, 0], 0, { n: 18, w: 3.6, d: 9, seed: 41 }), prop('clock', [0, 5, Z0], 0), prop('kwast', [-W, 0, 1.6], EAST, { h: 1.9 }),
];

const hallWith = (last: boolean): LevelData => ({
  id: last ? 'finale' : 'hall', room: 0, title: 'The Front Hall', chalk: last ? 2 : 0, record: last ? 2 : 0, signs: last ? ['minus', 'equals', 'double'] : [],
  spawn: { at: [1.6, 0, 4.2], yaw: 0.18, pitch: last ? 0.3 : 0.14 },
  bounds: { min: [-W, 0, Z0], max: [W, H, Z1] },
  solids: [
    box('floor', [-W - T, -0.8, Z0 - T], [HOLLOW.x0, 0, Z1 + T]), box('floor', [HOLLOW.x1, -0.8, Z0 - T], [W + T, 0, Z1 + T]),
    box('floor', [HOLLOW.x0, -0.8, Z0 - T], [HOLLOW.x1, 0, HOLLOW.z0]), box('floor', [HOLLOW.x0, -0.8, HOLLOW.z1], [HOLLOW.x1, 0, Z1 + T]),
    box('stone', [HOLLOW.x0, -0.8, HOLLOW.z0], [HOLLOW.x1, -0.4, HOLLOW.z1]),
    box('ceiling', [-W - T, H, Z0 - T], [W + T, H + T, Z1 + T]), box('wood', [BEAM, H - 0.7, Z0], [BEAM + 0.3, H, 1.6]),
    // The way to the corridor is on the left, under the furniture.
    ...wall('z', [-W - T, -W], Z0 - T, Z1 + T, 0, H, [{ from: -3.2, to: -1.6, y0: 0, y1: 2.6 }]), ...wall('z', [W, W + T], Z0 - T, Z1 + T, 0, H),
    ...wall('x', [Z1, Z1 + T], -W, W, 0, H), ...wall('x', [Z0 - T, Z0], -W, W, 0, H, [{ from: -0.65, to: 0.65, y0: DOOR, y1: DOOR + 2.2 }]),
    box('floor', [-W - PASS, -0.3, -3.5], [-W - T, 0, -1.3]), box('wall', [-W - PASS, 0, -3.5], [-W - T, 2.6, -3.2]), box('wall', [-W - PASS, 0, -1.6], [-W - T, 2.6, -1.3]),
    box('wall', [-W - PASS - T, 0, -3.5], [-W - PASS, 2.6, -1.3]), box('ceiling', [-W - PASS - T, 2.6, -3.5], [-W - T, 2.9, -1.3]),
    // Outside. Ink paints it behind the exit to the credits (`src/render/outside.ts`).
    box('stone', [-3, DOOR - 0.3, Z0 - 4], [3, DOOR, Z0 - T]), box('none', [-3, DOOR, Z0 - 4], [-2.9, 6, Z0 - T]), box('none', [2.9, DOOR, Z0 - 4], [3, 6, Z0 - T]),
  ],
  surfaces: [
    { id: 'front-door', at: [0, DOOR + 1.1, Z0], normal: '+z', up: '+y', size: [1.3, 2.2] },
    { id: 'opposite', at: [0, DOOR + 1.1, Z1], normal: '-z', up: '+y', size: [1.3, 2.2] },
    { id: 'tall-east', at: [W, H / 2, 2.6], normal: '-x', up: '+y', size: [2.4, H - 0.04] },
    { id: 'tall-south', at: [3, H / 2, Z1], normal: '-z', up: '+y', size: [2.4, H - 0.04] },
  ],
  bodies: pieces.map(([id, h, mass, z]) => ({ id, look: id, at: [FX, H - h / 2, z], size: [1.4, h, D], mass, writable: ['-y', '+x', '-x', '+z', '-z'] })),
  mechanisms: [
    { type: 'proof', id: 'proof', sign: 0 },
    { type: 'zone', id: 'threshold', min: [-0.65, 1.7, Z0], max: [0.65, 3, Z0 + 0.7], who: 'player' },
    { type: 'door', id: 'front', min: [-0.65, DOOR, Z0 - 0.1], max: [0.65, DOOR + 2.2, Z0], needs: ['proof', 'threshold'], latch: true, swing: 'left' },
  ],
  kwastSigns: [
    { kind: 'equals', a: { on: 'surface', id: 'front-door', u: 0, v: 0.35 }, b: { on: 'surface', id: 'opposite', u: 0, v: 0.35 }, ...(last ? {} : { fixed: true }) },
    ...pieces.map(([id]) => ({ kind: 'minus' as const, a: { on: 'body' as const, id, face: '-y' as const, u: 0, v: 0 }, ...(last ? {} : { fixed: true }) })),
  ],
  exits: [
    { id: 'corridor', min: [-W - 3.4, 0, -3.2], max: [-W - 2.2, 2.4, -1.6], to: 'corridor' },
    { id: 'outside', min: [-2.9, DOOR, Z0 - 4], max: [2.9, 6, Z0 - 2.9], to: 'credits' },
  ],
  solvedBy: 'front',
  dressing,
  sun: [-0.42, -0.8, 0.42],
  board: { at: [-3.4, 1.9, Z0 + 0.05], normal: '+z', size: [1.7, 1.3], text: last ? ['Last exam:', 'get out.'] : ['Front door:', 'out of order.', 'Lessons: left.'], hints: last ? ['The front door is too high and its stairs are gone. You have to make new ones.', 'Everything his chalk holds up comes down when you erase his = on the door. The furniture on the ceiling could be your stairs.', 'Go up through a − doorway. Push the bookcase, then the cabinet, then the bench in a row to the door. Then erase his =.'] : ['The front door only leads back into the school. First do the lessons in the classrooms.', 'The classrooms are in the corridor. The way there is the opening on the left.', 'Walk through the opening on the left, past the lockers.'] },
  cat: { at: last ? [2.2, 0, -8.4] : [-1.2, H, -6.4], ry: last ? -0.3 : 0.4, ceiling: !last },
  proof: { at: [3.1, 2.5, Z0 + 0.05], normal: '+z', size: [3.2, 2] },
  notes: [{ note: 'key', at: [W - 0.01, 0.5, 5.2], normal: '-x', size: [0.34, 0.34] }],
});

export const hall = hallWith(false);
export const finale = hallWith(true);
