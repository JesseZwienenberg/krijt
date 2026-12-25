import type { LevelData, PropDef, Solid } from '../contracts';
import { box, wall } from './build';

/**
 * 1. The Wardrobe. Idea: − lifts what you cannot push, and what falls up can press a button on the ceiling.
 * The wardrobe stands in a niche exactly as wide as itself, so there is no way around it.
 */
const W = 3.4, H = 4.5, BACK = -5, FRONT = 3.4;
const windows = [-3.2, -0.6, 2.0], ww = 1.7;

const desks: [number, number, number, number][] = [[-1.75, -1.5, 0.04, 1], [1.55, -1.6, -0.05, 0], [-1.7, 0.75, -0.05, 2], [1.65, 0.7, 0.07, 3]];
const furniture: Solid[] = desks.map(([x, z]) => box('none', [x - 0.55, 0, z - 0.35], [x + 0.55, 0.8, z + 0.8]));

const dressing: PropDef[] = [
  ...windows.map(z => ({ p: 'window', at: [W, 2.55, z] as [number, number, number], ry: -Math.PI / 2, o: { w: ww, h: 2.8, radiator: true } })),
  ...desks.map(([x, z, ry, items]) => ({ p: 'desk', at: [x, 0, z] as [number, number, number], ry, o: { items, chair: true, seed: Math.round((x + 9) * 31 + z * 7) } })),
  { p: 'beam', at: [0, H, -1.9], o: { w: 2 * W } },
  { p: 'beam', at: [0, H, 1.2], o: { w: 2 * W } },
  { p: 'lamp', at: [-1.7, H, 0], o: { drop: 0.95 } },
  { p: 'lamp', at: [1.7, H, 0], o: { drop: 0.95 } },
  { p: 'teacher', at: [-2.35, 0, -3.55], ry: Math.PI / 2 },
  { p: 'globe', at: [2.75, 0, -4.35], o: { stand: true } },
  { p: 'clock', at: [-1.7, 3.7, BACK], o: {} },
  { p: 'map', at: [-W, 2.3, 2.6], ry: Math.PI / 2 },
  { p: 'coats', at: [-W, 0, -1.55], ry: Math.PI / 2 },
  { p: 'abacus', at: [-1.95, 0, 3.1], ry: Math.PI },
  { p: 'bookshelf', at: [1.6, 0, 3.2], ry: Math.PI, o: { w: 1.7, h: 2.1, seed: 4 } },
  { p: 'papers', at: [0, 0, -0.5], o: { n: 13, w: 2.2, d: 6, seed: 3 } },
  { p: 'satchel', at: [-0.92, 0, 1.3], ry: 0.5 },
  { p: 'skirting', at: [0, 0, 0], o: { x: W, z0: BACK, z1: FRONT } },
];

export const wardrobe: LevelData = {
  id: 'r1-wardrobe',
  room: 1,
  title: 'The Wardrobe',
  chalk: 1,
  record: 1,
  signs: ['minus'],
  spawn: { at: [0, 0, 2.3], yaw: 0, pitch: 0.12 },
  bounds: { min: [-W, 0, -7.4], max: [W, H, FRONT] },
  solids: [
    box('floor', [-W - 0.3, -0.3, -7.7], [W + 0.3, 0, FRONT + 0.3]),
    box('ceiling', [-W - 0.3, H, BACK - 0.3], [W + 0.3, H + 0.3, FRONT + 0.3]),
    ...wall('z', [-W - 0.3, -W], BACK - 0.3, FRONT + 0.3, 0, H),
    ...wall('z', [W, W + 0.3], BACK - 0.3, FRONT + 0.3, 0, H, windows.map(z => ({ from: z - ww / 2, to: z + ww / 2, y0: 1.15, y1: 3.95 }))),
    ...wall('x', [FRONT, FRONT + 0.3], -W, W, 0, H),
    ...wall('x', [BACK - 0.3, BACK], -W, W, 0, H, [{ from: -0.6, to: 0.6, y0: 0, y1: 2.15 }]),
    // The bit of corridor behind the door.
    box('plaster', [-0.9, 0, -7.4], [-0.6, 2.5, BACK - 0.3]),
    box('plaster', [0.6, 0, -7.4], [0.9, 2.5, BACK - 0.3]),
    box('plaster', [-0.9, 0, -7.7], [0.9, 2.5, -7.4]),
    box('ceiling', [-0.9, 2.5, -7.7], [0.9, 2.7, BACK - 0.3]),
    // The niche: two piers that keep the wardrobe in its place.
    box('wood', [-0.98, 0, BACK], [-0.7, 2.5, BACK + 0.55]),
    box('wood', [0.7, 0, BACK], [0.98, 2.5, BACK + 0.55]),
    box('none', [-2.8, 0, -4.5], [-1.9, 0.85, -2.6]),
    box('none', [2.4, 0, -4.75], [3.1, 1.4, -3.95]),
    box('none', [0.7, 0, 2.82], [2.5, 2.1, FRONT]),
    ...furniture,
  ],
  surfaces: [
    { id: 'left', at: [-W, 2.3, 0.75], normal: '+x', up: '+y', size: [2.2, 2.4] },
  ],
  bodies: [
    { id: 'wardrobe', look: 'wardrobe', at: [0, 1.15, BACK + 0.46], size: [1.36, 2.3, 0.9], mass: 8, writable: ['+z'] },
  ],
  mechanisms: [
    { type: 'button', id: 'button', at: [0, H, BACK + 0.5], normal: '-y', size: [0.9, 0.6], mass: 1 },
    { type: 'door', id: 'door', min: [-0.6, 0, BACK - 0.25], max: [0.6, 2.15, BACK - 0.15], needs: ['button'], swing: 'left' },
  ],
  exits: [{ id: 'out', min: [-0.6, 0, -7.2], max: [0.6, 2.2, -6.3], to: 'r1-joint-effort' }],
  solvedBy: 'button',
  dressing,
  sun: [-0.7, -0.6, -0.36],
  board: { at: [1.75, 2.0, BACK + 0.05], normal: '+z', size: [1.6, 1.4], text: ['Way out: behind', 'the wardrobe.', '8 > 2: too heavy', 'to push.'], hints: ['The way out is behind the wardrobe. It is too heavy to push, so it has to move in another way.', 'Look up: the button that opens the door is on the ceiling, right above the wardrobe.', 'Tap the paper on the wardrobe and draw one straight stroke: −. Then it falls up.'] },
  cat: { at: [-2.5, H, -2.9], ry: 0.5, ceiling: true },
};
