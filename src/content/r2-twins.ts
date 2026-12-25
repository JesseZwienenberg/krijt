import type { LevelData } from '../contracts';
import { box, doorHole, EAST, prop, THICK as T, wall, wayOut } from './build';

/**
 * 7. Twins. Idea: an equation fixes the change, not the starting point.
 * The store is 3.3 m deep: your crate (0.8) and you behind it (0.5) leave 2 m. The twin has to go more than 3.
 */
const X0 = -3.4, GX = 0.7, X1 = 1.9, D = 1.65, H = 3.8, Z0 = -3.7, Z1 = 2.2;
const out = wayOut(-2.4, 0, -D, 'r2-ballast', ['button']);

export const twins: LevelData = {
  id: 'r2-twins', room: 2, title: 'Twins', chalk: 1, record: 1, signs: ['minus', 'equals'],
  spawn: { at: [-2.4, 0, 0.9], yaw: -0.75, pitch: -0.12 },
  bounds: { min: [X0, 0, Z0], max: [X1, H, Z1] },
  solids: [
    box('floor', [X0 - T, -T, Z0 - T], [X1 + T, 0, Z1 + T]), box('ceiling', [X0 - T, H, Z0 - T], [X1 + T, H + T, Z1 + T]),
    ...wall('z', [X0 - T, X0], -D - T, Z1 + T, 0, H), ...wall('z', [X1, X1 + T], Z0 - T, Z1 + T, 0, H, [], 'tiles'),
    ...wall('x', [D, Z1 + T], X0, GX, 0, H), ...wall('x', [Z1, Z1 + T], GX, X1, 0, H, [], 'tiles'),
    ...wall('x', [-D - T, -D], X0, -1.3, 0, H, [doorHole(-2.4)]),
    box('glass', [-1.3, 0, -D - 0.1], [GX, H, -D]), box('glass', [GX, 0, -D - 0.1], [GX + 0.1, H, D]),
    // Behind the front pane there is only a shallow show-case, so that you can look round the corner at the target.
    ...wall('x', [Z0 - T, Z0], -1.6, X1, 0, H, [], 'tiles'), box('tiles', [-1.6, 0, Z0], [-1.3, H, -D - T]),
    box('wood', [-1.3, 0, Z0], [GX, 0.12, -D - 0.1]), box('glass', [GX, 0, Z0], [GX + 0.1, H, -D - 0.1]),
    ...out.solids,
  ],
  surfaces: [],
  bodies: [
    { id: 'mine', look: 'crate', at: [-0.3, 0.4, 0.4], size: [0.8, 0.8, 0.8], mass: 1, writable: true },
    { id: 'twin', look: 'crate', at: [1.35, 0.4, 1.4], size: [0.8, 0.8, 0.8], mass: 1, writable: true },
  ],
  mechanisms: [{ type: 'button', id: 'button', at: [1.35, 0, -2.75], normal: '+y', size: [0.9, 0.9], mass: 1 }, out.door],
  exits: [out.exit], solvedBy: 'button',
  dressing: [
    prop('cardindex', [X0, 0, 0.9], EAST), prop('pulleys', [-1.4, 2.7, D], Math.PI), prop('clock', [-0.3, 2.9, D], Math.PI),
    prop('lamp', [-1.6, H, 0], 0, { drop: 0.8 }), prop('lamp', [1.35, H, -2.6], 0, { drop: 0.8 }), prop('orrery', [-0.5, 0.12, -2.8], 0.4),
    prop('papers', [-1.4, 0, 0], 0, { n: 6, w: 1.2, d: 1, seed: 4 }),
  ],
  sun: [-0.5, -0.75, -0.4],
  board: { at: [X0 + 0.05, 1.8, -0.55], normal: '+x', size: [1.4, 1.1], text: ['Move the crate', 'behind the glass', 'onto the button.'], hints: ['The crate behind the glass has to get onto the button, but you can only push your own.', 'With = on both crates, they make the same moves. Your side is too short to do it in one push.', 'Push, and erase the =. Pull your crate back, write the = again, and push once more.'] },
  cat: { at: [-0.1, 0.12, -3.2], ry: 0.3 },
};
