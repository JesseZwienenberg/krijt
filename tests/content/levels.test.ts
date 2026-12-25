import { describe, expect, it } from 'vitest';
import type { SimEvent } from '../../src/contracts';
import { LEVELS } from '../../src/content';
import { SOLUTIONS } from '../../src/content/solutions';
import { chalkUsed, compile, IDLE, start, step, Timeline } from '../../src/sim';

describe.each(LEVELS)('$id', level => {
  it('has a reference solution at the record', () => {
    const sols = SOLUTIONS.filter(s => s.level === level.id);
    expect(sols.length).toBeGreaterThan(0);
    for (const sol of sols) {
      const t = new Timeline(compile(level)), ev: SimEvent[] = [];
      for (let i = 0; i < sol.ticks; i++) {
        const w = sol.walk.find(x => i >= x.from && i < x.to);
        const look = w?.yaw !== undefined ? t.state.player.yaw - w.yaw : 0;
        ev.push(...t.advance({ move: w?.move ?? [0, 0], look: [look, 0], commands: sol.commands.filter(c => c.at === i).map(c => c.c) }));
      }
      expect(ev.filter(e => e.t === 'refused')).toEqual([]);
      expect(ev.some(e => e.t === 'solved')).toBe(true);
      expect(t.state.exited).not.toBeNull();
      expect(chalkUsed(t.state)).toBe(level.record);
    }
  });
  it('is at rest at the start', () => {
    const w = compile(level), s = start(w), before = structuredClone(s.bodies);
    for (let i = 0; i < 120; i++) step(w, s, IDLE);
    for (const id of w.bodyIds) before[id]!.pos.forEach((n, i) => expect(s.bodies[id]!.pos[i]).toBeCloseTo(n, 3));
  });
});

it('the wardrobe cannot be pushed aside', () => {
  const level = LEVELS[0]!, w = compile(level), s = start(w);
  for (let i = 0; i < 900; i++) step(w, s, { move: [Math.sin(i / 40), 1], look: [0, 0], commands: [] });
  expect(s.exited).toBeNull();
  expect(s.bodies.wardrobe!.pos[2]).toBe(level.bodies[0]!.at[2]);
});
