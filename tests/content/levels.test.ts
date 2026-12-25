import { describe, expect, it } from 'vitest';
import type { LevelData, Target } from '../../src/contracts';
import { finale, LEVELS, PLACES } from '../../src/content';
import { Pilot } from '../../src/content/pilot';
import { SOLUTIONS } from '../../src/content/solutions';
import { sees } from '../../tools/solver/search';
import { compile, IDLE, start, step, Timeline } from '../../src/sim';

const atRest = (level: LevelData): void => {
  const w = compile(level), s = start(w), before = structuredClone(s);
  for (let i = 0; i < 120; i++) step(w, s, IDLE);
  for (const id of w.bodyIds) before.bodies[id]!.pos.forEach((n, i) => expect(s.bodies[id]!.pos[i], id).toBeCloseTo(n, 3));
  before.player.pos.forEach((n, i) => expect(s.player.pos[i]).toBeCloseTo(n, 2));
};

describe.each([...LEVELS, finale])('$id', level => {
  const sols = SOLUTIONS.filter(s => s.level === level.id);
  it('has a reference solution', () => expect(sols.length).toBeGreaterThan(0));
  it.each(sols)('can be solved: $name', sol => {
    const p = new Pilot(level);
    let most = 0;
    const tick = p.tick.bind(p);
    p.tick = i => { tick(i); most = Math.max(most, p.chalk); };
    // Nobody can write on what they cannot see from where they stand.
    const write = p.write.bind(p), move = p.move.bind(p), look = (t: Target): void => expect(sees(p.world, p.s, t), `${t.id} is not in sight at tick ${p.s.tick}`).toBe(true);
    // Colour means done, so from then on there is only walking left.
    const todo = (): void => { if (level.room) expect(p.had('solved'), 'the room is painted, but there is still something to write').toBe(false); };
    p.write = (kind, ...on) => { todo(); for (const t of on) { look(t); write(kind, t); } return p; };
    p.move = (id, which, t) => { todo(); look(t); return move(id, which, t); };
    sol.play(p);
    expect(p.events.filter(e => e.t === 'refused')).toEqual([]);
    expect(p.had('solved')).toBe(true);
    expect(p.s.exited).not.toBeNull();
    if (sol === sols[0]) expect(most).toBe(level.record);
    // The recording alone gives exactly the same end.
    const again = new Timeline(compile(level));
    for (const i of p.time.record()) again.advance(i);
    expect(again.state).toEqual(p.s);
  });
  it('is at rest at the start', () => atRest(level));
});

it.each(PLACES)('$id is at rest at the start', level => atRest(level));

it('the wardrobe cannot be pushed aside', () => {
  const level = LEVELS[0]!, w = compile(level), s = start(w);
  for (let i = 0; i < 900; i++) step(w, s, { move: [Math.sin(i / 40), 1], look: [0, 0], commands: [] });
  expect(s.exited).toBeNull();
  expect(s.bodies.wardrobe!.pos[2]).toBe(level.bodies[0]!.at[2]);
});
