import type { LevelData } from '../contracts';
import { box, doorHole, EAST, prop, THICK as T, wall, wayOut, WEST } from './build';

/**
 * 11. The Uneven Door. Idea: twice as big and twice as fast is four times as high, and the way back makes you small again.
 * Off a platform of 0.8 m the feet reach 4 × 0.8 + 1.7 = 4.9 m.
 * The papers on the ledge hang on the back of the wall, where nobody can see them from below, not even a giant. Whoever
 * turns round at the door looks at them. The door opens for a giant too, because not fitting is the point; the room is done when you are small again.
 */
const W = 4.6, H = 9.8, Z0 = -10.4, Z1 = 6, UP = 4.2, EDGE = -3.8, STEP = 0.8, SZ = 3.6, DX = 0.1;
const out = wayOut(DX, UP, Z0, 'r3-ceiling-exam', ['up']);

export const unevenDoor: LevelData = {
  id: 'r3-uneven-door', room: 3, title: 'The Uneven Door', chalk: 2, record: 2, signs: ['minus', 'equals', 'double'],
  spawn: { at: [1.6, STEP, 5.2], yaw: 0.25, pitch: -0.3 },
  bounds: { min: [-W, 0, Z0], max: [W, H, Z1] },
  solids: [
    box('floor', [-W - T, -T, Z0 - T], [W + T, 0, Z1 + T]), box('glass', [-W - T, H, Z0 - T], [W + T, H + T, Z1 + T]),
    box('wood', [-W, 0, SZ], [W, STEP, Z1]), box('wood', [3.4, 0, SZ - 0.5], [W, STEP / 2, SZ]),
    box('wood', [-W, 0, Z0], [W, UP, EDGE]),
    ...wall('z', [-W - T, -W], Z0 - T, Z1 + T, 0, H), ...wall('z', [W, W + T], Z0 - T, Z1 + T, 0, H), ...wall('x', [Z1, Z1 + T], -W, W, 0, H),
    // The front of the ledge: open on the right, a wall on the left with paper on its back.
    ...wall('x', [EDGE - T, EDGE], -W, W, UP, H, [{ from: 0, to: 3.6, y0: UP, y1: H }]),
    // A post between the two papers, or they look like one from the side.
    box('wood', [-1.74, UP, EDGE - T - 0.05], [-1.57, H, EDGE - T]),
    ...wall('x', [Z0 - T, Z0], -W, W, 0, H, [doorHole(DX, UP)]),
    ...out.solids,
  ],
  surfaces: [
    { id: 'step', at: [-1.2, 0, 2.3], normal: '+y', up: '-z', size: [1.6, 2.4] },
    { id: 'middle', at: [1.8, 0, -1.2], normal: '+y', up: '-z', size: [2.8, 4.6] },
    { id: 'big', at: [-3.19, UP + 2.35, EDGE - T], normal: '-z', up: '+y', size: [2.8, 4.6] },
    { id: 'small', at: [-0.77, UP + 1.2, EDGE - T], normal: '-z', up: '+y', size: [1.5, 2.3] },
  ],
  bodies: [],
  mechanisms: [
    { type: 'zone', id: 'up', min: [-W, UP, Z0], max: [W, H, EDGE - 0.4], who: 'player' }, out.door,
    { type: 'zone', id: 'small', min: [-W, UP, Z0], max: [W, H, EDGE - 0.4], who: 'player', fits: 1 },
  ],
  exits: [out.exit], solvedBy: 'small',
  dressing: [
    prop('wallbars', [-W, 0, 1.4], EAST, { w: 2.4, h: 3 }), prop('wallbars', [W, 0, 0.6], WEST, { w: 2.4, h: 3 }), prop('hoop', [2.9, 3.1, EDGE], 0),
    prop('ropes', [3.8, H - 0.05, 2.4], 0, { drop: 7, n: 2 }), prop('mats', [-3.6, 0, -2.9], 0.1, { n: 5 }), prop('vault', [-3.4, STEP, 5], EAST),
    prop('chair', [-3.4, UP, -9.3], 0.4, {}, 0.5), prop('desk', [-2.2, UP, -9.6], 0.1, { items: 3, seed: 3 }, 0.5), prop('chair', [3.8, UP, -8.8], -0.7, {}, 2),
    prop('clock', [-2.4, UP + 3.4, Z0], 0), prop('dumbbells', [3.9, STEP, 5.5], WEST), prop('papers', [0, 0, 0.4], 0, { n: 10, w: 3.4, d: 5, seed: 17 }),
  ],
  sun: [-0.3, -0.88, -0.36],
  board: { at: [-1.3, 2.2, EDGE + 0.05], normal: '+z', size: [1.7, 1.3], text: ['Get up to the ledge.', 'Then fit through', 'the door.'], hints: ['The way out is on the ledge, much higher than you can climb.', 'Things come out of a ×2 opening twice as big and twice as fast. That throws you up high.', 'Join the two papers on the floor, with ×2 on the large one, and drop into the small one. On the ledge, do the same on the back of the wall.'] },
  cat: { at: [0.5, UP, -4], ry: 0.2 },
  notes: [{ note: 'round', at: [-W + 0.01, UP + 0.6, -7], normal: '+x', size: [0.34, 0.34] }],
};
