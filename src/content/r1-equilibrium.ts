import type { LevelData } from '../contracts';
import { box, doorHole, EAST, prop, SILL, THICK as T, wall, wayOut, windows } from './build';

/**
 * 4. Equilibrium. Idea: balance means "no reason to change", not "at the bottom".
 * You are on the pan of an old book lift: 2 + 3 against 4 + 1. The door only opens when the pan stands
 * still at its height, so riding or gliding past does nothing.
 */
/** The pan counts up to REST + PAN / 2 = 0.42 m from the door sill, just under the 0.45 m that you can step. */
const REST = 0.34;
const S = 1.5, H = 9.2, UP = 3.6, TOP = 7.1, R: [number, number] = [1.7, 3.9], RX = (R[0] + R[1]) / 2, PAN = 0.16;
const out = wayOut(0, UP, -S, 'hall', ['rest'], { sill: true }), win = windows(1, R[1], 4.4, [0], { w: 1.4, h: 5 });
const rail = { min: PAN / 2, max: TOP + PAN / 2, maxSpeed: 1.2 };

export const equilibrium: LevelData = {
  id: 'r1-equilibrium', room: 1, title: 'Equilibrium', chalk: 1, record: 1, signs: ['minus'],
  spawn: { at: [-0.75, PAN, 1.2], yaw: -0.25, pitch: -0.1 },
  bounds: { min: [-S, 0, -S], max: [R[1], H, S] },
  solids: [
    box('floor', [-S - T, -T, -S - T], [R[1] + T, 0, S + T]), box('ceiling', [-S - T, H, -S - T], [R[1] + T, H + T, S + T]),
    ...wall('z', [-S - T, -S], -S - T, S + T, 0, H),
    ...wall('z', [R[1], R[1] + T], -S - T, S + T, 0, H, win.holes), ...win.panes,
    ...wall('x', [S, S + T], -S, R[1], 0, H),
    ...wall('x', [-S - T, -S], -S, R[1], 0, H, [{ ...doorHole(0, UP), y0: UP - SILL }]),
    box('glass', [S + 0.06, 0, -S], [S + 0.14, H, S]),
    ...out.solids,
  ],
  surfaces: [],
  bodies: [
    { id: 'mine', look: 'pan', at: [0, PAN / 2, 0], size: [2 * S - 0.04, PAN, 2 * S - 0.04], mass: 0.5, writable: false, rail },
    { id: 'theirs', look: 'pan', at: [RX, TOP + PAN / 2, 0], size: [2.1, PAN, 2 * S - 0.04], mass: 0.5, writable: false, rail },
    { id: 'trunk', look: 'trunk', at: [0.95, PAN + 0.4, -0.7], size: [0.9, 0.8, 0.7], mass: 3, writable: true, strappedTo: 'mine' },
    { id: 'four', look: 'trunk', at: [RX - 0.4, TOP + PAN + 0.45, 0], size: [1.1, 0.9, 0.9], mass: 4, writable: true, strappedTo: 'theirs' },
    { id: 'one', look: 'crate', at: [RX + 0.62, TOP + PAN + 0.4, 0.3], size: [0.8, 0.8, 0.8], mass: 1, writable: true, strappedTo: 'theirs' },
  ],
  mechanisms: [
    { type: 'pulley', id: 'rope', a: 'mine', b: 'theirs' },
    { type: 'zone', id: 'rest', min: [-S, UP - PAN / 2 - REST, -S], max: [-S + 0.25, UP - PAN / 2 + REST, S], who: 'body', still: true },
    out.door,
  ],
  exits: [out.exit], solvedBy: 'door',
  dressing: [
    ...win.props, prop('marks', [-1.1, UP - 1.2, -S], 0, { h: 1.2 }), prop('marks', [-S, UP - 2.2, -0.9], EAST, { h: 2.2 }), prop('pulleys', [0, H - 0.9, -S], 0), prop('lamp', [-0.3, H, 0.5], 0, { drop: 0.5 }),
    prop('clock', [2.8, 6.2, -S], 0), prop('map', [2.7, 2.2, -S], 0),
  ],
  sun: [-0.6, -0.7, -0.2],
  board: { at: [-0.7, 1.75, -S + 0.05], normal: '+z', size: [1.6, 1.2], text: ['Stop the lift at', 'the door up there.', 'You + trunk: 2 + 3', 'Other side: 4 + 1'], hints: ['The way out is the door above you. It only opens when your lift stands still in front of it.', 'Both sides weigh 5, so nothing moves. Make the trunk beside you lighter, and you go up.', 'Write − on your trunk. Just before the door, stop time and tap the − to erase it.'] },
  cat: { at: [0.7, H, -0.7], ry: 0.5, ceiling: true },
};
