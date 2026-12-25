import { describe, expect, it } from 'vitest';
import type { Intent, Target } from '../../src/contracts';
import { levelById } from '../../src/content';
import { compile, start } from '../../src/sim';
import { perform, replay, search } from '../../tools/solver/search';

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

it('a piece of a recording cannot write on what is out of sight', () => {
  const w = compile(levelById('r3-uneven-door')!), s = start(w), at = (id: string): Target => ({ on: 'surface', id, u: 0, v: 0 });
  const writes = (id: string): Intent => ({ move: [0, 0], look: [0, 0], commands: [{ t: 'write', kind: 'equals', target: at(id), ink: 1 }] });
  perform(w, s, { do: 'play', intents: [writes('big')] }); expect(s.signs).toHaveLength(0);
  perform(w, s, { do: 'play', intents: [writes('step')] }); expect(s.signs).toHaveLength(1);
});
