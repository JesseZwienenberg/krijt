import type { LevelData } from '../contracts';
import { box, doorHole, EAST, prop, THICK as T, wall, wayOut, windows } from './build';

/**
 * 2. Joint Effort. Idea: forces add. 1.5 up does not lift 2 down, but 1.5 + 1 does.
 * The table lies in a recess, so it can only go up. The crate below it sticks out a little, so that it reads as a thing of
 * its own, and is seen through a pane of glass in the floor. The gap between table and glass is too narrow to fall into.
 */
const W = 3, H = 5.3, Z0 = -7, Z1 = 4, LEDGE = 3, EDGE = -2.6, TZ = -1.8, B = -1.4, PANE = -0.75, LIP = 1.2;
const out = wayOut(0, LEDGE, Z0, 'r1-umbrella', ['up']), win = windows(1, W, 2.4, [-0.4, 2.2], { radiator: true });

export const jointEffort: LevelData = {
  id: 'r1-joint-effort', room: 1, title: 'Joint Effort', chalk: 2, record: 2, signs: ['minus'],
  spawn: { at: [0, 0, 3.1], yaw: 0, pitch: -0.05 },
  bounds: { min: [-W, B, Z0], max: [W, H, Z1] },
  solids: [
    // The floor around the recess (x ±0.75), and the rims at x ±0.5 on which the table lies.
    box('floor', [-W - T, B - T, Z0 - T], [-0.75, 0, Z1 + T]), box('floor', [0.75, B - T, Z0 - T], [W + T, 0, Z1 + T]),
    box('floor', [-0.75, B - T, LIP], [0.75, 0, Z1 + T]), box('floor', [-0.75, B - T, Z0 - T], [0.75, 0, EDGE]),
    box('tiles', [-0.75, B - T, EDGE], [-0.5, -0.12, -1.0]), box('tiles', [0.5, B - T, EDGE], [0.75, -0.12, -1.0]),
    box('tiles', [-0.75, B - T, -1.0], [-0.5, 0, LIP]), box('tiles', [0.5, B - T, -1.0], [0.75, 0, LIP]),
    box('tiles', [-0.5, B - T, EDGE], [0.5, B + 0.15, LIP]),
    box('glass', [-0.5, -0.06, PANE], [0.5, 0, LIP]),
    // A low kerb around the glass, or the recess looks like a sheet of paper on the floor.
    box('wood', [-0.75, 0, PANE], [-0.55, 0.1, LIP + 0.2]), box('wood', [0.55, 0, PANE], [0.75, 0.1, LIP + 0.2]), box('wood', [-0.55, 0, LIP], [0.55, 0.1, LIP + 0.2]),
    // The ledge.
    box('wood', [-W, 0, Z0], [W, LEDGE, EDGE]),
    box('ceiling', [-W - T, H, Z0 - T], [W + T, H + T, Z1 + T]),
    ...wall('z', [-W - T, -W], Z0 - T, Z1 + T, 0, H),
    ...wall('z', [W, W + T], Z0 - T, Z1 + T, 0, H, win.holes), ...win.panes,
    ...wall('x', [Z1, Z1 + T], -W, W, 0, H),
    ...wall('x', [Z0 - T, Z0], -W, W, 0, H, [doorHole(0, LEDGE)]),
    box('none', [-W, 0, 1.0], [-2.1, 0.85, 2.8]), box('none', [1.5, 0, 3.6], [W, 2.1, Z1]),
    ...out.solids,
  ],
  surfaces: [],
  bodies: [
    { id: 'table', look: 'table', at: [0, -0.045, TZ], size: [1.4, 0.15, 1.4], mass: 1.5, writable: ['+y'] },
    { id: 'crate', look: 'crate', at: [0, B + 0.55, -1.2], size: [0.8, 0.8, 0.8], mass: 1, writable: ['+z'] },
  ],
  mechanisms: [{ type: 'zone', id: 'up', min: [-W, LEDGE, Z0], max: [W, H, EDGE - 0.3], who: 'player' }, out.door],
  exits: [out.exit], solvedBy: 'up',
  dressing: [
    ...win.props,
    prop('beam', [0, H, 1.6], 0, { w: 2 * W }), prop('lamp', [-1.8, H, 1.2], 0, { drop: 0.9 }), prop('lamp', [1.8, H, -4.8], 0, { drop: 0.6 }),
    prop('teacher', [-2.55, 0, 1.9], EAST), prop('bookshelf', [2.25, 0, Z1], Math.PI, { w: 1.4, h: 2.1, seed: 8 }),
    prop('coats', [-W, 0, -1.2], EAST), prop('map', [-W, LEDGE + 1.1, -4.6], EAST), prop('clock', [1.9, LEDGE + 1.6, Z0], 0),
    prop('abacus', [-1.9, LEDGE, -6.4], 0.2), prop('globe', [2.2, LEDGE, -6.2], 0, { stand: true }),
    prop('papers', [0.2, 0, 2.2], 0, { n: 9, w: 2, d: 2, seed: 5 }), prop('plant', [2.5, 0, -2.1], 0),
  ],
  sun: [-0.7, -0.62, -0.3],
  board: { at: [-1.9, 1.7, EDGE + 0.05], normal: '+z', size: [1.5, 1.2], text: ['Way out: up there.', 'Ride the table.', '1.5 + ? > 2'], hints: ['The way out is on the ledge above you. You need something that carries you up there.', 'A − makes the table pull up with 1.5, but you weigh 2. There is a crate under the table that can help.', 'Write − on the crate and stand on the table. Then write − on the table too.'] },
  cat: { at: [2.3, LEDGE, -3.2], ry: 0.3 },
};
