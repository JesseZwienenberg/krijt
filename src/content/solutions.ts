import type { Command } from '../contracts';

/** Reference solutions. `at` is the tick a command is given; `walk` holds the stick from one tick to another. */
export interface Solution { level: string; ticks: number; commands: { at: number; c: Command }[]; walk: { from: number; to: number; move: [number, number]; yaw?: number }[] }

export const SOLUTIONS: Solution[] = [
  {
    level: 'r1-wardrobe', ticks: 420,
    commands: [{ at: 10, c: { t: 'write', kind: 'minus', target: { on: 'body', id: 'wardrobe', face: '+z', u: 0, v: 0.2 }, ink: 1 } }],
    walk: [{ from: 130, to: 420, move: [0, 1] }],
  },
];
