import type { BodyDef, Intent, LevelData, SimEvent, Target, V3 } from '../../src/contracts';
import { compile, IDLE, Timeline } from '../../src/sim';

/** An empty hall of 40 × 20 × 40 m, with the floor at 0. */
export const hall = (o: Partial<LevelData> = {}): LevelData => ({
  id: 'test', room: 0, title: '', chalk: 9, record: 0, signs: [], spawn: { at: [0, 0, 0], yaw: 0 }, bounds: { min: [-20, 0, -20], max: [20, 20, 20] },
  solids: [{ look: 'floor', min: [-20, -1, -20], max: [20, 0, 20] }, { look: 'ceiling', min: [-20, 20, -20], max: [20, 21, 20] }],
  surfaces: [], bodies: [], mechanisms: [], exits: [], solvedBy: '', dressing: [], sun: [0, -1, 0],
  board: { at: [0, -50, 0], normal: '+z', size: [1, 1], text: [], hints: ['', '', ''] }, ...o,
});
export const crate = (id: string, at: V3, o: Partial<BodyDef> = {}): BodyDef => ({ id, look: 'crate', at, size: [0.8, 0.8, 0.8], mass: 1, writable: true, ...o });
export const on = (id: string): Target => ({ on: 'body', id, face: '+z', u: 0, v: 0 });
export const game = (l: LevelData): Timeline => new Timeline(compile(l));
export const run = (t: Timeline, n: number, i: Partial<Intent> = {}): SimEvent[] => {
  const ev: SimEvent[] = [];
  for (let k = 0; k < n; k++) ev.push(...t.advance({ ...IDLE, ...i }));
  return ev;
};
export const write = (t: Timeline, kind: 'minus' | 'equals' | 'double', target: Target): SimEvent[] => t.advance({ ...IDLE, commands: [{ t: 'write', kind, target, ink: 0 }] });
