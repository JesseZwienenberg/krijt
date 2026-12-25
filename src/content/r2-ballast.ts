import type { LevelData } from '../contracts';
import { box, doorHole, EAST, prop, SILL, THICK as T, wall, wayOut, WEST, windows } from './build';

/**
 * 8. Ballast. Idea: with everything in balance, what you hold decides where you go.
 * Platform 1 and you 2 hang against 3 upward. The key at the bottom wants 4 crates of weight: platform, you and a crate.
 * The gate is much higher than you are: stopping about there is enough, because this room is about balance and not about timing.
 */
const W = 3.2, H = 8.4, Z1 = 3.6, E = -1, S = 0.95, BACK = E - 2, DOWN = -6.4, MID = -3.2, TX: [number, number] = [1.35, 3.2], TC = 2.3, P = 0.16;
const GATE = { w: 1.7, h: 3.5 }, CAGE = 1.35;
const out = wayOut(0, MID, BACK, 'hall', ['key'], { latch: true, sill: true, ...GATE }), win = windows(-1, -W, 2.6, [0.4, 2.4], { w: 1.4, radiator: true });
const rail = (base: number, half: number): { min: number; max: number; maxSpeed: number } => ({ min: base + half, max: base + half - DOWN - P, maxSpeed: 1.5 });

export const ballast: LevelData = {
  id: 'r2-ballast', room: 2, title: 'Ballast', chalk: 3, record: 3, signs: ['minus', 'equals'],
  spawn: { at: [0.1, 0, 2.7], yaw: -0.12, pitch: -0.08 },
  bounds: { min: [-W, DOWN, BACK], max: [W, H, Z1] },
  solids: [
    box('floor', [-W - T, DOWN, E], [W + T, 0, Z1 + T]), box('stone', [-W - T, DOWN - T, BACK - T], [W + T, DOWN, Z1 + T]),
    box('ceiling', [-W - T, H, BACK - T], [W + T, H + T, Z1 + T]),
    box('wall', [-W, DOWN, BACK], [-S - 0.02, H, E]), box('wall', [S + 0.02, DOWN, BACK], [TX[0], H, E]),
    // The trunk's own shaft goes up from the floor, behind glass.
    box('stone', [TX[0], DOWN, BACK], [W, 0, E]), box('glass', [TX[0], 0, E - 0.1], [W, H, E]),
    ...wall('z', [-W - T, -W], BACK - T, Z1 + T, DOWN, H, win.holes), ...win.panes,
    ...wall('z', [W, W + T], BACK - T, Z1 + T, DOWN, H),
    ...wall('x', [Z1, Z1 + T], -W, W, 0, H), ...wall('x', [BACK - T, BACK], -W, W, DOWN, H, [{ ...doorHole(0, MID, GATE), y0: MID - SILL }]),
    ...out.solids,
  ],
  surfaces: [],
  bodies: [
    { id: 'platform', look: 'platform', at: [0, DOWN + P / 2, (E + BACK) / 2], size: [2 * S, P, 1.96], mass: 1, writable: ['+y'], rail: rail(DOWN, P / 2) },
    { id: 'trunk', look: 'cage', at: [TC, CAGE / 2, (E + BACK) / 2 - 0.05], size: [1.5, CAGE, 1.2], mass: 3, writable: ['+z'], rail: rail(0, CAGE / 2) },
    { id: 'crate', look: 'crate', at: [-1.7, 0.4, 0.4], size: [0.8, 0.8, 0.8], mass: 1, writable: true },
  ],
  mechanisms: [{ type: 'button', id: 'key', at: [0, DOWN, (E + BACK) / 2], normal: '+y', size: [0.9, 0.9], mass: 4 }, out.door,
    // The key opens the gate, and the room is done when you stand in it.
    { type: 'zone', id: 'through', min: [-GATE.w / 2, MID - 0.5, BACK - 1.6], max: [GATE.w / 2, MID + GATE.h, BACK - 0.35], who: 'player' }],
  exits: [out.exit], solvedBy: 'through',
  dressing: [
    ...win.props, prop('marks', [-S - 0.02, MID - 2.2, -2], EAST, { h: 2.2 }), prop('marks', [S + 0.02, MID - 2.2, -2], WEST, { h: 2.2 }), // The ropes lead the eye down to the platform, and the map and the clock tell you which way you face down there.
    prop('ropes', [-S + 0.12, H, BACK + 0.14], 0, { drop: H - DOWN - 0.2, n: 1 }), prop('ropes', [S - 0.12, H, BACK + 0.14], 0, { drop: H - DOWN - 0.2, n: 1 }),
    prop('map', [0, MID - 1.6, E], Math.PI), prop('clock', [0, -0.9, E], Math.PI),
    prop('labbench', [1.9, 0, Z1 - 0.05], Math.PI, { w: 2.1 }), prop('flasks', [1.6, 0.9, 3.3], Math.PI),
    prop('pulleys', [-2.1, 5.4, E], 0), prop('clock', [-2.1, 3.6, E], 0), prop('scales', [W - 0.5, 0, 0.6], -1.2),
    prop('lamp', [0, H, 1.8], 0, { drop: 3 }), prop('papers', [0, 0, 1.6], 0, { n: 8, w: 1.8, d: 2, seed: 14 }), prop('ladder', [-W, 0, 1.4], EAST, { h: 3.4 }),
  ],
  sun: [0.66, -0.66, -0.34],
  board: { at: [-2.1, 1.75, E + 0.05], normal: '+z', size: [1.6, 1.3], text: ['A platform waits', 'down the shaft.', '1. Down: button.', '2. Halfway up: door.'], hints: ['The door is halfway down the shaft. The button that opens it is at the very bottom, and needs a lot of weight.', 'Deep in the shaft lies a wooden platform. Let the caged trunk lift it: = on both, − on the trunk. With you on it, it hovers. A crate in your arms makes it sink.', 'At the bottom, write − on the crate you hold. You rise. Let go of it at the door: with only you on it, the platform hangs still.'] },
  cat: { at: [-2.7, 0, -0.5], ry: 0.4 },
  notes: [{ note: 'door', at: [-1.5, 0.5, Z1 - 0.01], normal: '-z', size: [0.34, 0.34] }],
};
