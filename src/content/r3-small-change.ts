import type { LevelData } from '../contracts';
import { box, doorHole, prop, THICK as T, wall, wayOut } from './build';

/**
 * 10. Small Change. Idea: a doorway that doubles also halves, and ×2 undoes it: ⅛ × 8 = 1.
 * A normal crate (0.8) does not fit through the hole of 0.6 m, and neither do you.
 */
const W = 3.6, H = 4.9, Z0 = -4, Z1 = 4, HX = -1.3, CZ = -7.2;
const out = wayOut(1.9, 0, Z0, 'r3-uneven-door', ['button']);

export const smallChange: LevelData = {
  id: 'r3-small-change', room: 3, title: 'Small Change', chalk: 3, record: 2, signs: ['minus', 'equals', 'double'],
  spawn: { at: [-0.4, 0, 3.2], yaw: 0.1, pitch: -0.06 },
  bounds: { min: [-W, 0, CZ], max: [W, H, Z1] },
  solids: [
    box('floor', [-W - T, -T, CZ - T], [W + T, 0, Z1 + T]), box('ceiling', [-W - T, H, Z0 - T], [W + T, H + T, Z1 + T]),
    ...wall('z', [-W - T, -W], Z0 - T, Z1 + T, 0, H), ...wall('z', [W, W + T], Z0 - T, Z1 + T, 0, H), ...wall('x', [Z1, Z1 + T], -W, W, 0, H),
    ...wall('x', [Z0 - T, Z0], -W, W, 0, H, [doorHole(1.9), { from: HX - 0.3, to: HX + 0.3, y0: 0, y1: 1 }]),
    // Behind the skirting board.
    ...wall('z', [-2.9, -2.6], CZ - T, Z0 - T, 0, 2.4, [], 'plaster'), ...wall('z', [0, 0.3], CZ - T, Z0 - T, 0, 2.4, [], 'plaster'),
    ...wall('x', [CZ - T, CZ], -2.6, 0, 0, 2.4, [], 'plaster'), box('ceiling', [-2.9, 2.4, CZ - T], [0.3, 2.7, Z0 - T]),
    box('none', [-3.4, 0, 3.2], [-1.6, 0.9, Z1]),
    ...out.solids,
  ],
  surfaces: [
    { id: 'left', at: [-W, 2.4, 0.4], normal: '+x', up: '+y', size: [3.4, 4.6] },
    { id: 'right', at: [W, 2.4, 0.4], normal: '-x', up: '+y', size: [3.4, 4.6] },
  ],
  bodies: [{ id: 'crate', look: 'crate', at: [0.9, 0.4, -1.6], size: [0.8, 0.8, 0.8], mass: 1, writable: true }],
  mechanisms: [{ type: 'button', id: 'button', at: [HX, 0, -5.9], normal: '+y', size: [0.8, 0.8], mass: 1 }, out.door],
  exits: [out.exit], solvedBy: 'button',
  dressing: [
    prop('workbench', [-2.5, 0, 3.6], Math.PI, { w: 1.8 }), prop('toolboard', [-2.5, 1.7, Z1], Math.PI, { w: 1.6 }), prop('sawhorse', [2.6, 0, 3.3], 0.5),
    prop('bigpencil', [0.6, 0, 3.6], 1.35, { l: 2.6 }), prop('ruler', [0.45, 0, Z0 + 0.06], 0, { l: 3 }), prop('desk', [-2.2, 0, -6.6], 0.3, { items: 2, seed: 7 }, 0.4), prop('chair', [-0.5, 0, -6.7], -0.6, {}, 0.4),
    prop('clock', [0.2, 3.9, Z0], 0), prop('lamp', [-1.2, H, 0.4], 0, { drop: 0.9 }), prop('lamp', [1.2, H, 0.4], 0, { drop: 0.9 }), prop('beam', [0, H, 2.8], 0, { w: 2 * W }),
    prop('papers', [0, 0, 0.8], 0, { n: 8, w: 2.4, d: 3, seed: 31 }),
  ],
  sun: [-0.4, -0.8, -0.44],
  board: { at: [-1.3, 2.6, Z0 + 0.05], normal: '+z', size: [1.9, 1.5], text: ['The button behind', 'the small hole', 'needs a weight of 1.', '1/8 < 1'], hints: ['The button behind the small hole opens the door. You and the crate are both too big for the hole.', '×2 on one side of a doorway makes things bigger one way, and smaller the other way.', 'Write = on both walls and ×2 on one. Walk into the big side with the crate. Behind the hole, put the ×2 on the crate.'] },
  cat: { at: [-0.4, 0, -3.5], ry: 0.4 },
};
