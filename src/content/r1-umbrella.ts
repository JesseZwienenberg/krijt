import type { LevelData } from '../contracts';
import { box, doorHole, EAST, prop, stairs, THICK as T, wall, wayOut, WEST, windows } from './build';

/**
 * 3. The Umbrella. Idea: what you carry counts too. 2 down and 1 up on a mass of 3 is a third of gravity.
 * The gap is 4.1 m. You alone get 2.9 m across, a crate that you let go of in the air 3.8 m, and with − on it 4.7 m. The stairs in the trench lead back out of the pit.
 */
const W = 3.2, H = 4.2, Z0 = -9, Z1 = 5.4, FAR = -2.9, PIT = -4.6, GAP = -4.1;
const out = wayOut(0, FAR, Z0, 'r1-equilibrium', ['over']), win = windows(-1, -W, 1.9, [1.2, 3.8], { radiator: true }), low = windows(1, W, 0.4, [-6.2, -8]);

export const umbrella: LevelData = {
  id: 'r1-umbrella', room: 1, title: 'The Umbrella', chalk: 1, record: 1, signs: ['minus'],
  spawn: { at: [0.2, 0, 1.5], yaw: 0.05, pitch: -0.38 },
  bounds: { min: [-W, PIT, Z0], max: [W, H, Z1] },
  solids: [
    box('floor', [-W - T, PIT, 0], [2, 0, Z1 + T]), box('floor', [2, PIT, 4.6], [W + T, 0, Z1 + T]),
    ...stairs([2, W], 4.6, 0, 0, PIT, PIT),
    box('stone', [-W - T, PIT - T, Z0 - T], [W + T, PIT, Z1 + T]),
    box('floor', [-W - T, PIT, Z0 - T], [W + T, FAR, GAP]),
    box('ceiling', [-W - T, H, Z0 - T], [W + T, H + T, Z1 + T]),
    ...wall('z', [-W - T, -W], Z0 - T, Z1 + T, PIT, H, win.holes), ...win.panes,
    ...wall('z', [W, W + T], Z0 - T, Z1 + T, PIT, H, low.holes), ...low.panes,
    ...wall('x', [Z1, Z1 + T], -W, W, 0, H),
    ...wall('x', [Z0 - T, Z0], -W, W, FAR, H, [doorHole(0, FAR)]),
    box('none', [-W, FAR, Z0], [-1.4, FAR + 2.1, Z0 + 0.4]),
    ...out.solids,
  ],
  surfaces: [],
  bodies: [{ id: 'crate', look: 'crate', at: [-1.1, 0.4, 0.5], size: [0.8, 0.8, 0.8], mass: 1, writable: true }],
  mechanisms: [{ type: 'zone', id: 'over', min: [-W, FAR, Z0], max: [W, H, GAP - 0.4], who: 'player' }, out.door],
  exits: [out.exit], solvedBy: 'over',
  dressing: [
    ...win.props, ...low.props,
    prop('beam', [0, H, 2.6], 0, { w: 2 * W }), prop('beam', [0, H, -1.5], 0, { w: 2 * W }), prop('beam', [0, H, -5.6], 0, { w: 2 * W }),
    prop('lamp', [0, H, -6.6], 0, { drop: 2.4 }), prop('lamp', [1.4, H, 3.6], 0, { drop: 0.9 }),
    prop('bookshelf', [-2.3, FAR, Z0], 0, { w: 1.7, h: 2.1, seed: 12 }), prop('globe', [2.4, FAR, -8.2], 0, { stand: true }),
    prop('coats', [W, 0, 4.4], WEST), prop('map', [1.75, 0.3, Z0], 0), prop('clock', [-1.6, 1.6, Z0], 0), prop('marks', [-W, PIT, -0.8], EAST, { h: 4.6 }),
    prop('papers', [0, FAR, -5.4], 0, { n: 10, w: 2.2, d: 3, seed: 6 }), prop('papers', [-0.4, PIT, -1.5], 0, { n: 7, w: 2, d: 1, seed: 2 }), prop('plant', [-2.7, 0, 4.8], 0),
  ],
  sun: [0.66, -0.64, -0.38],
  board: { at: [W - 0.05, 0.75, -3.7], normal: '-x', size: [1.9, 1.5], text: ['Get across.', 'Too far to fall?', 'Fall slower.'], hints: ['The way out is across the gap. If you just walk off the edge, you fall too fast to reach it.', 'Whatever you hold falls with you. A crate that falls up would slow you down.', 'Pick up the crate, write − on it, and walk off the edge while you hold it.'] },
  cat: { at: [-0.6, H, -4.2], ry: 0.2, ceiling: true },
  notes: [{ note: 'tea', at: [-W + 0.01, PIT + 0.6, -1.2], normal: '+x', size: [0.34, 0.34] }],
};
