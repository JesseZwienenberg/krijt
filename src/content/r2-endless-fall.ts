import type { LevelData } from '../contracts';
import { box, doorHole, prop, THICK as T, wall, wayOut, WEST, windows, EAST } from './build';

/**
 * 6. The Endless Fall. Idea: speed survives a doorway, so falling can be saved up and aimed.
 * v² = 2 · 10 · distance: four times past a 5 m drop gives 20 m/s. The barricade wants 18.
 */
const X0 = -4.7, X1 = 3.4, H = 5, Z0 = -3.8, Z1 = 3.8, M = 0.6;
// The papers are as large as one doorway, so the two = signs always line up, and the opening is wider than the paper
// opposite: whatever comes out of there fast enough hits the planks. The falling happens to the side of that line (F),
// so that you do not stand in the way of your own shot.
const F = -1.1, PW = 1.3, GAP = 1, TALL = 3.4;
// The passage behind the planks is wide enough to walk around a crate that has just arrived there.
const hall = -6, DX = 2.4, out = wayOut(DX, 0, hall, 'r2-twins', ['planks']);

const lib = windows(1, X1, 2.6, [2.2], { radiator: true });
export const endlessFall: LevelData = {
  id: 'r2-endless-fall', room: 2, title: 'The Endless Fall', chalk: 1, record: 1, signs: ['minus', 'equals'],
  spawn: { at: [-3.4, 0, 2.3], yaw: -0.7, pitch: -0.08 },
  bounds: { min: [X0, 0, hall], max: [X1, H, Z1] },
  solids: [
    box('floor', [X0 - T, -T, hall - T], [X1 + T, 0, Z1 + T]), box('ceiling', [X0 - T, H, Z0 - T], [X1 + T, H + T, Z1 + T]),
    ...wall('z', [X0 - T, X0], Z0 - T, Z1 + T, 0, H), ...wall('z', [X1, X1 + T], Z0 - T, Z1 + T, 0, H, lib.holes), ...lib.panes,
    ...wall('x', [Z1, Z1 + T], X0, X1, 0, H), ...wall('x', [Z0 - T, Z0], X0, X1, 0, H, [{ from: M - GAP, to: M + GAP, y0: 0, y1: TALL }]),
    // Behind the planks: a short passage to the door.
    box('plaster', [M - GAP - T, 0, hall], [M - GAP, TALL + 0.3, Z0 - T]), box('plaster', [X1, 0, hall], [X1 + T, TALL + 0.3, Z0 - T]),
    box('ceiling', [M - GAP - T, TALL + 0.3, hall - T], [X1 + T, TALL + 0.6, Z0 - T]),
    ...wall('x', [hall - T, hall], M - GAP - T, X1, 0, TALL + 0.3, [doorHole(DX)]),
    box('none', [X0, 0, -3.6], [X0 + 0.4, 3.6, -0.8]), box('none', [X0, 0, 0.8], [X0 + 0.4, 3.6, 3.6]),
    ...out.solids,
  ],
  surfaces: [
    { id: 'floor', at: [F, 0, 0], normal: '+y', up: '-z', size: [PW, 2.2] },
    { id: 'ceiling', at: [F, H, 0], normal: '-y', up: '-z', size: [PW, 2.2] },
    { id: 'wall', at: [M, 1.7, Z1], normal: '-z', up: '+y', size: [PW, 3.2] },
  ],
  bodies: [{ id: 'crate', look: 'crate', at: [-2.9, 0.4, -1.7], size: [0.8, 0.8, 0.8], mass: 1, writable: true }],
  mechanisms: [{ type: 'barricade', id: 'planks', min: [M - GAP, 0, Z0 - 0.2], max: [M + GAP, TALL, Z0 - 0.05], speed: 18 }, out.door],
  exits: [out.exit], solvedBy: 'planks',
  dressing: [
    ...lib.props, prop('bookwall', [X0, 0, -2.2], EAST, { w: 2.8, h: 3.6, ladder: true }), prop('bookwall', [X0, 0, 2.2], EAST, { w: 2.8, h: 3.6, ladder: false }),
    prop('telescope', [2.7, 0, 3.1], -2.4), prop('cardindex', [X1, 0, -1.4], WEST), prop('clock', [X1, 3.4, -1.4], WEST),
    prop('lamp', [-2.4, H, 2.2], 0, { drop: 1 }), prop('lamp', [-2.4, H, -2.6], 0, { drop: 1 }), prop('scales', [-1.5, 0, -3.3], 0.3),
    prop('papers', [0.4, 0, 0], 0, { n: 16, w: 2.6, d: 6, seed: 21 }),
  ],
  sun: [-0.62, -0.68, -0.38],
  board: { at: [-2.4, 2.3, Z0 + 0.05], normal: '+z', size: [1.6, 1.3], text: ['Break the planks.', 'You need speed.'], hints: ['The way out is behind the planks. Only something very fast can break them.', 'Things get faster as long as they fall. With = on the floor and the ceiling, a crate never stops falling.', 'Let the crate fall through a few times and stop time. Then drag the = from the ceiling to the wall opposite the planks.'] },
  cat: { at: [2.7, 0, -3.2], ry: -0.4 },
  notes: [{ note: 'shelf', at: [X0 + 0.01, 0.6, 0], normal: '+x', size: [0.34, 0.34] }],
};
