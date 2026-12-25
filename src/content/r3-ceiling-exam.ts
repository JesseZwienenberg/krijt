import type { LevelData } from '../contracts';
import { box, doorHole, EAST, kerb, prop, stairs, THICK as T, wall, wayOut, windows } from './build';

/**
 * 12. The Ceiling Exam. Idea: − works on a doorway, because a doorway passes its sign on to everything that goes through.
 * The button wants 4: you and the crate are 3, the crate with ×2 is 8. The papers across the chasm face away from
 * this side, so the doorway can only be moved there by someone who is already over there.
 */
const W = 4, H = 8, NEAR = 0, FAR = -11.6, Z0 = -19, Z1 = 9.4, PIT = -4.6, PZ = 7;
const out = wayOut(0, 0, Z0, 'hall', ['button']), win = windows(1, W, 3.6, [-2.6, -5.8, -9], { h: 4 });

export const ceilingExam: LevelData = {
  id: 'r3-ceiling-exam', room: 3, title: 'The Ceiling Exam', chalk: 3, record: 3, signs: ['minus', 'equals', 'double'],
  spawn: { at: [-0.6, 0, 8.4], yaw: 0, pitch: 0.1 },
  bounds: { min: [-W, PIT, Z0], max: [W, H, Z1] },
  solids: [
    box('floor', [-W - T, PIT, NEAR], [2.8, 0, Z1 + T]), kerb(-W, 2.8, NEAR), box('floor', [2.8, PIT, 4.8], [W + T, 0, Z1 + T]), ...stairs([2.8, W], 4.8, 0, 0, PIT, PIT),
    box('stone', [-W - T, PIT - T, Z0 - T], [W + T, PIT, Z1 + T]), box('floor', [-W - T, PIT, Z0 - T], [W + T, 0, FAR]),
    box('ceiling', [-W - T, H, Z0 - T], [W + T, H + T, Z1 + T]),
    ...wall('z', [-W - T, -W], Z0 - T, Z1 + T, PIT, H), ...wall('z', [W, W + T], Z0 - T, Z1 + T, PIT, H, win.holes), ...win.panes,
    ...wall('x', [Z1, Z1 + T], -W, W, 0, H), ...wall('x', [Z0 - T, Z0], -W, W, 0, H, [doorHole(0)]),
    ...wall('x', [FAR - T, FAR], -W, W, 0, H, [{ from: -1.2, to: 1.2, y0: 0, y1: H }]),
    ...out.solids,
  ],
  surfaces: [
    { id: 'west', at: [-W, H / 2, PZ], normal: '+x', up: '+y', size: [2.4, H - 0.04] },
    { id: 'east', at: [W, H / 2, PZ], normal: '-x', up: '+y', size: [2.4, H - 0.04] },
    { id: 'back-west', at: [-2.6, H / 2, FAR - T], normal: '-z', up: '+y', size: [2.2, H - 0.04] },
    { id: 'back-east', at: [2.6, H / 2, FAR - T], normal: '-z', up: '+y', size: [2.2, H - 0.04] },
  ],
  bodies: [{ id: 'crate', look: 'crate', at: [-1.6, 0.4, 4.4], size: [0.8, 0.8, 0.8], mass: 1, writable: true }],
  mechanisms: [{ type: 'button', id: 'button', at: [0, H, -5.8], normal: '-y', size: [1.2, 1.2], mass: 4 }, out.door,
    // The button opens the door. The room is done when you are down on the floor in front of it.
    { type: 'zone', id: 'down', min: [-W, 0, Z0], max: [W, 1.8, FAR - T], who: 'player', needs: ['button'] }],
  exits: [out.exit], solvedBy: 'down',
  dressing: [
    ...win.props, prop('wallbars', [-W, 0, 3.4], EAST, { w: 2.4, h: 3 }), prop('mats', [-3.2, 0, 1], 0, { n: 6 }), prop('vault', [1.8, 0, 8.6], 0.2),
    prop('chair', [-3, 0, -18], 0.4, {}, 2), prop('bigpencil', [2.9, 0, -17.6], 0.5, { l: 3 }), prop('hoop', [2.4, 3.4, Z0], 0), prop('clock', [-2.2, 5.4, Z0], 0),
    prop('papers', [0, 0, 5], 0, { n: 9, w: 2, d: 5, seed: 23 }), prop('dumbbells', [0.6, 0, 9.1], Math.PI),
  ],
  sun: [-0.66, -0.66, -0.36],
  board: { at: [W - 0.05, 2.1, 2.9], normal: '-x', size: [2.5, 1.7], text: ['Button: on the ceiling.', '2 + 1 < 4', 'A doorway passes', 'its sign on.'], hints: ['The button on the ceiling opens the door across the gap. It needs a weight of 4.', 'A doorway passes its sign on. Walk through a doorway with a − and you fall up, with all you hold.', 'Write = on both walls and − on one. Carry the crate through, put it on the button and write ×2 on it.'] },
  cat: { at: [-1, H, -2.6], ry: 0.3, ceiling: true },
};
