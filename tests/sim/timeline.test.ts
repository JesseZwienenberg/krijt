import { expect, it } from 'vitest';
import type { WorldState } from '../../src/contracts';
import { clone } from '../../src/sim';
import { crate, game, hall, on, run, write } from './kit';

const messy = () => {
  const t = game(hall({ bodies: [crate('a', [0, 0.4, -2]), crate('b', [6, 3, 3])] }));
  const seen: WorldState[] = [];
  let r = 7;
  for (let i = 0; i < 400; i++) {
    seen.push(clone(t.state));
    r = (r * 16807) % 2147483647;
    if (i === 90) write(t, 'minus', on('b'));
    else if (i === 200) write(t, 'double', on('a'));
    else run(t, 1, { move: [((r % 200) - 100) / 100, 0.8], look: [((r % 90) - 45) / 1000, 0] });
  }
  return { t, seen };
};

it('gives the same result for the same input', () => {
  expect(messy().t.state).toEqual(messy().t.state);
});

it('rewinds through every tick to an identical state', () => {
  const { t, seen } = messy();
  for (let i = seen.length - 1; i >= 0; i--) { expect(t.back()).toBe(true); expect(t.state).toEqual(seen[i]); }
  expect(t.back()).toBe(false);
});

it('goes on from a rewound moment exactly as before', () => {
  const { t } = messy(), end = clone(t.state), log = t.record();
  for (let i = 0; i < 150; i++) t.back();
  for (const i of log.slice(-150)) t.advance(i);
  expect(t.state).toEqual(end);
});

it('counts the chalk an attempt took, also when a sign was wiped off, but not what was rewound', () => {
  const t = game(hall({ bodies: [crate('a', [0, 0.4, -2])] })); expect(t.chalk).toBe(0);
  write(t, 'minus', on('a')); run(t, 5); t.advance({ move: [0, 0], look: [0, 0], commands: [{ t: 'erase', sign: t.state.signs[0]!.id }] }); run(t, 5);
  expect(t.state.signs).toHaveLength(0); expect(t.chalk).toBe(1);
  while (t.back()) { /* to the start */ } expect(t.chalk).toBe(0);
});
