import { expect, it } from 'vitest';
import type { LevelData } from '../../src/contracts';
import { bodyBox, landing } from '../../src/sim';
import { crate, game, hall, on, run, write } from './kit';

const take = { commands: [{ t: 'context' as const }] };
/** Picks the crate up, looks where it would land, lets go and compares. */
const check = (l: LevelData, before: (t: ReturnType<typeof game>) => void = () => {}): ReturnType<typeof landing> => {
  const t = game(l); run(t, 1, take); expect(t.state.player.holding).toBe('c'); before(t); run(t, 2);
  const to = landing(t.world, t.state)!; run(t, 1, take); expect(t.state.player.holding).toBe(null); run(t, 200);
  const real = bodyBox(t.world, t.state, 'c'); for (const k of ['min', 'max'] as const) to.box[k].forEach((n, i) => expect(n).toBeCloseTo(real[k][i]!, 2));
  return to;
};

it('shows where a crate will stand: on the floor, on another crate, and on a tray', () => {
  expect(check(hall({ bodies: [crate('c', [0, 0.4, -0.9])] }))!.box.min[1]).toBeCloseTo(0, 3);
  expect(check(hall({ bodies: [crate('c', [0, 0.4, -0.9]), crate('low', [5, 0.15, -0.9], { size: [0.8, 0.3, 0.8] })] }), t => { t.state.bodies.low!.pos = [0, 0.15, -1.1]; })!.box.min[1]).toBeCloseTo(0.3, 3);
  const beam = { type: 'seesaw' as const, id: 's', pivot: [0, 0.2, -1] as [number, number, number], axis: 'x' as const, notches: [2], preload: { mass: 16, at: 2 }, tilt: 0.02, width: 1.4, side: 0 };
  expect(check(hall({ spawn: { at: [2, 0, 0.6], yaw: 0 }, mechanisms: [beam], bodies: [crate('c', [2, 1.4, -0.4])] }))!.box.min[1]).toBeGreaterThan(0.1);
});
it('goes to the ceiling for a crate that falls up, and shows nothing with empty hands', () => {
  const t = game(hall({ bodies: [crate('c', [0, 0.4, -0.9])] })); expect(landing(t.world, t.state)).toBe(null);
  run(t, 1, take); write(t, 'minus', on('c')); const to = landing(t.world, t.state)!; expect(to.up).toBe(true); expect(to.box.max[1]).toBeCloseTo(20, 3);
});
