import { expect, it } from 'vitest';
import type { Target } from '../../src/contracts';
import { levelById } from '../../src/content';
import { Pilot } from '../../src/content/pilot';
import { SOLUTIONS } from '../../src/content/solutions';

/**
 * A right idea must not fail on where exactly a sign stands on its paper. The solutions are played with every = moved
 * about. The papers that you walk into get theirs at the height of a hand, from the floor or from the ceiling you stand on.
 */
const ENTER: Record<string, Record<string, 'floor' | 'ceiling'>> = {
  'r2-here-is-there': {}, 'r3-small-change': {}, 'r3-uneven-door': {},
  'r3-ceiling-exam': { west: 'floor', 'back-west': 'ceiling' }, finale: { 'tall-south': 'floor' },
};
/** Spread evenly over -1 … 1. */
const spread = (n: number, base: number): number => { let f = 1, r = 0; for (let i = n; i > 0; i = Math.floor(i / base)) { f /= base; r += f * (i % base); } return 2 * r - 1; };

for (const [id, enter] of Object.entries(ENTER)) for (const sol of SOLUTIONS.filter(s => s.level === id)) it(`${id}, ${sol.name}: the = can stand anywhere`, () => {
  const level = levelById(id)!;
  for (let i = 1; i <= 40; i++) {
    const p = new Pilot(level), write = p.write.bind(p), move = p.move.bind(p), used: string[] = []; let k = 0;
    const shift = (t: Target): Target => {
      if (t.on !== 'surface') return t;
      const [w, h] = level.surfaces.find(s => s.id === t.id)!.size, a = spread(i + 7 * k, 2), b = spread(i + 7 * k++, 3), from = enter[t.id], hand = 1.4 + 0.5 * b - h / 2;
      const u = from ? 0 : a * (w / 2 - 0.3), v = from === 'floor' ? hand : from === 'ceiling' ? -hand : b * (h / 2 - 0.3);
      used.push(`${t.id} ${u.toFixed(2)}, ${v.toFixed(2)}`); return { ...t, u, v };
    };
    p.write = (kind, ...on) => write(kind, ...(kind === 'equals' ? on.map(shift) : on));
    p.move = (sign, which, t) => move(sign, which, p.s.signs.find(g => g.id === sign)?.kind === 'equals' ? shift(t) : t);
    try { sol.play(p); } catch (e) { throw new Error(`with = at ${used.join(' and ')}: ${String(e)}`); }
    expect(p.s.exited, used.join(' and ')).not.toBeNull();
  }
}, 30_000);
