import type { LevelData } from '../contracts';
import { box, doorHole, EAST, kerb, prop, stairs, THICK as T, wall, wayOut, WEST, windows } from './build';

/**
 * 9. The Seesaw. Idea: twice the size is eight times the mass, and distance multiplies again: 8 × 4 = 16 × 2.
 * While it leans over, the far end of the plank hangs 0.9 m below the far floor, so it is only a bridge in balance.
 */
const W = 4, H = 5.6, Z0 = -8.4, Z1 = 7, L = 4.7, PIT = -3.6, FAR = 0.2, PY = -0.15, SIDE = 1.55, PW = 1.2;
/** The slot leaves room for a doubled crate on any tray, and is still too narrow around the trays to fall into. */
const GAP = SIDE + 0.9, END = L + 0.2;
const out = wayOut(0, FAR, Z0, 'r3-small-change', ['beam']), win = windows(-1, -W, 2.9, [2.2, 5], { h: 2.6 });

export const seesaw: LevelData = {
  id: 'r3-seesaw', room: 3, title: 'The Seesaw', chalk: 1, record: 1, signs: ['minus', 'equals', 'double'],
  spawn: { at: [-1.8, 0, 6], yaw: -0.25, pitch: -0.12 },
  bounds: { min: [-W, PIT, Z0], max: [W, H, Z1] },
  solids: [
    // The near floor leaves a slot for the plank and its trays, which stay in reach along the whole right-hand side.
    box('floor', [-W - T, PIT, 0], [-PW / 2 - 0.05, 0, Z1 + T]), box('floor', [GAP, PIT, 0], [W + T, 0, Z1 + T]),
    kerb(-W + 1.1, -PW / 2 - 0.05, 0), kerb(GAP, W, 0),
    box('floor', [-PW / 2 - 0.05, PIT, END], [GAP, 0, Z1 + T]),
    box('stone', [-W - T, PIT - T, Z0 - T], [W + T, PIT, Z1 + T]), box('floor', [-W - T, PIT, Z0 - T], [W + T, FAR, -L - 0.05]),
    ...stairs([-W, -W + 1.1], 0, 0, -4.2, PIT, PIT),
    box('ceiling', [-W - T, H, Z0 - T], [W + T, H + T, Z1 + T]),
    ...wall('z', [-W - T, -W], Z0 - T, Z1 + T, PIT, H, win.holes), ...win.panes, ...wall('z', [W, W + T], Z0 - T, Z1 + T, PIT, H),
    ...wall('x', [Z1, Z1 + T], -W, W, 0, H), ...wall('x', [Z0 - T, Z0], -W, W, FAR, H, [doorHole(0, FAR)]),
    box('none', [2.6, FAR, -7.9], [W, FAR + 1.2, -6.2]),
    ...out.solids,
  ],
  surfaces: [],
  bodies: [{ id: 'crate', look: 'crate', at: [SIDE, PY + Math.sin(0.11) + 0.4, 1], size: [0.8, 0.8, 0.8], mass: 1, writable: true }],
  mechanisms: [{ type: 'seesaw', id: 'beam', pivot: [0, PY, 0], axis: 'z', notches: [1, 2, 3, 4], preload: { mass: 16, at: 2 }, tilt: 0.11, width: PW, side: SIDE }, out.door],
  exits: [out.exit], solvedBy: 'beam',
  dressing: [
    ...win.props, prop('wallbars', [W, 0, 5.3], WEST, { w: 2.4, h: 2.8 }), prop('vault', [3.2, FAR, -7], 0.1),
    prop('mats', [-3, 0, 6.2], 0.1, { n: 4 }), prop('ropes', [-3.4, H, -6.2], 0, { drop: 4.2, n: 3 }), prop('hoop', [2.4, 3.6, Z0], 0),
    prop('dumbbells', [-3.3, 0, 3.6], EAST), prop('beam', [0, H, 2.6], 0, { w: 2 * W }), prop('beam', [0, H, -2.6], 0, { w: 2 * W }),
    prop('lamp', [-1.6, H, 4], 0, { drop: 1.1 }), prop('lamp', [1.6, H, -6], 0, { drop: 1.1 }), prop('clock', [-2.1, 4.4, Z0], 0), prop('chair', [-3.4, 0, 0.7], EAST, {}, 1.7),
  ],
  sun: [0.62, -0.7, -0.36],
  board: { at: [W - 0.05, 1.75, 0.9], normal: '-x', size: [2.5, 1.6], text: ['Balance the beam.', 'Far side: 16 crates,', '2 m from the middle.', '16 × 2 = ? × 4'], hints: ['The beam is your bridge, but only in balance. On the far side hang 16 crates, 2 m from the middle. You have one crate, and trays at 1, 2, 3 and 4 m.', 'The last tray counts the most: 4 m. And ×2 makes a crate twice as big, which is 8 times as heavy.', 'Put the crate on the last tray first. Then write ×2 on it, because after that you cannot lift it.'] },
  cat: { at: [1.6, FAR, -5.6], ry: -0.2 },
};
