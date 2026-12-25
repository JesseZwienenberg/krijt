import type { Exit, LevelData, Mechanism, PropDef, Solid } from '../contracts';
import { box, EAST, prop, THICK as T, wall, WEST } from './build';

/**
 * The Corridor. Doors on both sides, and a last one that keeps its distance from anyone who looks at it.
 * From z = -13 on the walls repeat every 4 m, so that the shy end can jump back unseen.
 */
const W = 1.6, H = 3.6, Z1 = 2, HOME = -17, FAR = 40, BAY = 4, LAST = HOME - FAR - 2, DH = 2.15;
interface Door { side: 1 | -1; z: number; glyph: string; light?: boolean; to?: string; needs?: string }
const doors: Door[] = [
  { side: 1, z: -2.6, glyph: '−', to: 'r1-wardrobe' }, { side: -1, z: -4.8, glyph: '→' },
  { side: -1, z: -8, glyph: '=', to: 'r2-here-is-there', needs: 'r1-equilibrium' }, { side: 1, z: -6.6, glyph: '( )', light: true }, { side: 1, z: -10.8, glyph: '≠' },
];
const solids: Solid[] = [], mechanisms: Mechanism[] = [], exits: Exit[] = [], dressing: PropDef[] = [];
for (const s of [1, -1] as const) {
  const open = doors.filter(d => d.side === s && d.to), at: [number, number] = s > 0 ? [W, W + T] : [-W - T, -W];
  solids.push(...wall('z', at, LAST, Z1 + T, 0, H, open.map(d => ({ from: d.z - 0.6, to: d.z + 0.6, y0: 0, y1: DH }))));
}
doors.forEach((d, i) => {
  const wall0 = d.side * W, ry = d.side > 0 ? WEST : EAST;
  dressing.push(prop('classdoor', [wall0, 0, d.z], ry, { glyph: d.glyph, light: !!d.light, open: !!d.to }));
  if (!d.to) return;
  const x = (a: number, b: number): [number, number] => (d.side > 0 ? [W + a, W + b] : [-W - b, -W - a]);
  const [a, b] = x(T, 1.7), [c, e] = x(1.7, 2), [p, q] = x(0.1, 0.2), [m, n] = x(0.7, 1.7);
  solids.push(box('floor', [a, -T, d.z - 0.9], [b, 0, d.z + 0.9]), box('plaster', [a, 0, d.z - 0.9], [b, 2.4, d.z - 0.6]), box('plaster', [a, 0, d.z + 0.6], [b, 2.4, d.z + 0.9]), box('plaster', [c, 0, d.z - 0.9], [e, 2.4, d.z + 0.9]), box('ceiling', [Math.min(a, c), 2.4, d.z - 0.9], [Math.max(b, e), 2.7, d.z + 0.9]));
  // The first room was never locked. A door swings away from the corridor.
  if (d.needs) mechanisms.push({ type: 'done', id: `done-${i}`, level: d.needs }, { type: 'door', id: `door-${i}`, min: [p, 0, d.z - 0.6], max: [q, DH, d.z + 0.6], needs: [`done-${i}`], swing: d.side < 0 ? 'left' : 'right' });
  exits.push({ id: `room-${i}`, min: [m, 0, d.z - 0.6], max: [n, 2.2, d.z + 0.6], to: d.to });
});
// One bay, again and again.
for (let z = -13; z - BAY > LAST; z -= BAY) dressing.push(prop('lamp', [0, H, z - 2], 0, { drop: 0.6 }), prop('beam', [0, H, z], 0, { w: 2 * W }));
for (let z = -13; z > HOME; z -= BAY) dressing.push(prop('lockers', [-W, 0, z - 2], EAST, { n: 4 }));

export const corridor: LevelData = {
  id: 'corridor', room: 0, title: 'The Corridor', chalk: 0, record: 0, signs: [],
  spawn: { at: [0, 0, 1], yaw: 0, pitch: 0 },
  bounds: { min: [-W, 0, HOME - 24], max: [W, H, Z1] },
  solids: [
    box('floor', [-W - T, -T, LAST], [W + T, 0, Z1 + T]), box('ceiling', [-W - T, H, LAST], [W + T, H + T, Z1 + T]),
    ...wall('x', [Z1, Z1 + T], -W, W, 0, H), box('plaster', [-W, 0, LAST - T], [W, H, LAST]), ...solids,
  ],
  surfaces: [],
  bodies: [{ id: 'end', look: 'endwall', at: [0, H / 2, HOME - 0.15], size: [2 * W, H, 0.3], mass: 1000, writable: false, fixedXZ: true, rail: { min: H / 2, max: H / 2, maxSpeed: 0 } }],
  mechanisms: [
    ...mechanisms, { type: 'done', id: 'ready', level: 'r2-ballast' },
    { type: 'shy', id: 'shy', body: 'end', exit: 'last', toward: '-z', far: FAR, period: BAY, grow: 1.15, shrink: 1 },
  ],
  exits: [
    ...exits, { id: 'last', min: [-0.6, 0, HOME], max: [0.6, 2.15, HOME + 0.35], to: 'r3-seesaw', needs: ['ready'] },
    { id: 'hall', min: [-W, 0, Z1 - 0.35], max: [W, 2.4, Z1], to: 'hall' },
  ],
  solvedBy: '',
  dressing: [
    ...dressing, prop('classdoor', [0, 0, Z1], Math.PI, { glyph: '', light: false }), prop('bell', [-W, 0, -1.2], EAST), prop('notices', [-W, 0, -2.2], EAST), prop('plant', [1.3, 0, 1.5], 0),
    prop('trophies', [W, 0, -8.6], WEST), prop('radiator', [-W, 0, -6.4], EAST), prop('lamp', [0, H, -3], 0, { drop: 0.6 }), prop('lamp', [0, H, -8], 0, { drop: 0.6 }), prop('papers', [0, 0, -5], 0, { n: 9, w: 1, d: 10, seed: 51 }),
  ],
  sun: [0.2, -0.95, -0.24],
  board: { at: [-W + 0.05, 1.7, -10.9], normal: '+x', size: [1.5, 1.1], text: ['Do not stare', 'at the last door.'], hints: ['Doors with a light on have a lesson behind them. The last door is different.', 'The last door moves away when you walk towards it and look at it.', 'It is shy. Turn around and walk to it backwards.'] },
  cat: { at: [0.9, 0, -9.4], ry: 0 },
  notes: [{ note: 'bell', at: [W - 0.01, 0.35, 0.4], normal: '-x', size: [0.3, 0.3] }],
};
