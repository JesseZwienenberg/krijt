import { describe, expect, it } from 'vitest';
import { Guide, type Now } from '../../src/app/guide';
import { LEVELS, levelById } from '../../src/content';
import { GOALS } from '../../src/content/guide';
import type { Command } from '../../src/contracts';
import { compile, start, Timeline } from '../../src/sim';

const play = (id: string, learned: string[] = [], solved: string[] = []) => {
  const world = compile(levelById(id)!), time = new Timeline(world, start(world, solved)), guide = new Guide(learned, () => {});
  const see = (more: Partial<Now> = {}) => guide.see({ world, state: time.state, dt: 1 / 60, page: false, busy: false, context: null, solved: x => solved.includes(x), ...more });
  const run = (n: number, move: [number, number] = [0, 0], commands: Command[] = [], look: [number, number] = [0, 0]) => { for (let i = 0; i < n; i++) { time.advance({ move, look, commands: i ? [] : commands }); see(); } return see()?.id; };
  return { guide, see, run, time };
};
const paper = { on: 'body', id: 'wardrobe', face: '+z', u: 0, v: 0 } as const;

describe('the guide', () => {
  it('teaches walking, looking and the way in the hall', () => {
    const g = play('hall'); expect(g.see()?.id).toBe('walk');
    expect(g.run(60, [0, 1])).toBe('look'); expect(g.run(30, [0, 0], [], [0.05, 0])).toBe('hall');
  });
  it('leads through the first room, one step at a time', () => {
    const g = play('r1-wardrobe', ['walk', 'look']); expect(g.see()?.id).toBe('wardrobe');
    expect(g.see({ page: true })?.id).toBe('stroke'); g.guide.failed(); g.guide.failed(); expect(g.see({ page: true })?.id).toBe('button');
    expect(g.run(1, [0, 0], [{ t: 'freeze', on: true }, { t: 'write', kind: 'minus', target: paper, ink: 1 }])).toBe('play');
    expect(g.run(240, [0, 0], [{ t: 'freeze', on: false }])).toBe('open');
  });
  it('sees a − on the wall, and what to do about it', () => {
    const g = play('r1-wardrobe', ['walk', 'look']); expect(g.run(1, [0, 0], [{ t: 'write', kind: 'minus', target: { on: 'surface', id: 'left', u: 0, v: 0 }, ink: 1 }])).toBe('wall');
  });
  it('says where to go in every other room, once', () => {
    for (const l of LEVELS.slice(1)) {
      expect(GOALS[l.id], l.id).toBeTruthy(); const known = ['walk', 'look', 'write'], g = play(l.id, known, ['r1-wardrobe']);
      expect(g.see()?.text).toBe(GOALS[l.id]); g.run(900); expect(known).toContain(`goal ${l.id}`);
    }
  });
  it('points at the blackboard after a while, and is silent once it was asked', () => {
    const g = play('r1-umbrella', ['walk', 'look', 'write', 'goal r1-umbrella'], ['r1-wardrobe']); expect(g.see()).toBeNull();
    expect(g.run(80 * 60)).toBe('stuck'); g.guide.asked(); expect(g.run(100 * 60)).toBeUndefined();
  });
});
