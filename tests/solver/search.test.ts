import { describe, expect, it } from 'vitest';
import { levelById } from '../../src/content';
import { replay, search } from '../../tools/solver/search';

describe('the solver', () => {
  const level = levelById('r1-wardrobe')!;
  it('finds the wardrobe without knowing the idea', () => {
    const r = search(level, { seed: 1, ticks: 400_000, first: true });
    expect(r.found[0]?.key).toBe('− wardrobe');
    expect(replay(level, {}, r.found[0]!.moves)).toEqual(r.found[0]);
  });
  it('finds nothing without chalk, or when the wardrobe takes none', () => {
    expect(search(level, { seed: 1, ticks: 100_000, limits: { chalk: 0 } }).found).toEqual([]);
    expect(search(level, { seed: 1, ticks: 200_000, limits: { forbid: (_, t) => t.id === 'wardrobe' } }).found).toEqual([]);
  });
});
