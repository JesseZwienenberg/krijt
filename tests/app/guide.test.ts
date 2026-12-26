import { describe, expect, it } from 'vitest';
import { Guide, type Now } from '../../src/app/guide';
import { LEVELS, levelById } from '../../src/content';
import { GOALS } from '../../src/content/guide';
import type { Command } from '../../src/contracts';
import { assumption, compile, start, Timeline } from '../../src/sim';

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
  it('says how to go back when the last = is gone too early', () => {
    const g = play('finale', ['walk', 'look']), his = g.time.state.signs.find(x => assumption(g.time.world, x))!;
    g.run(1, [0, 0], [{ t: 'erase', sign: his.id }]); expect(g.run(600)).toBeUndefined(); expect(g.run(420)).toBe('over');
    // With a way up under the door there is nothing to warn about.
    const b = g.time.state.bodies.bookcase!; b.pos = [0, b.pos[1], -9.5]; expect(g.run(1)).toBeUndefined();
  });
  it('says how to get furniture out of the hollow', () => {
    const g = play('finale', ['walk', 'look']), his = g.time.state.signs.find(x => x.a.on === 'body')!; g.time.state.player.pos = [3, 0.85, 4];
    g.run(1, [0, 0], [{ t: 'erase', sign: his.id }]); expect(g.run(240)).toBe('sunk');
  });
  it('tells a giant at the last door where the paper is', () => {
    const g = play('r3-uneven-door', ['walk', 'look']); Object.assign(g.time.state.player, { scale: 2, pos: [1.7, 6, -8] }); expect(g.run(90)).toBe('big');
  });
  it('points at the blackboard after a while, and is silent once it was asked', () => {
    const g = play('r1-umbrella', ['walk', 'look', 'write', 'goal r1-umbrella'], ['r1-wardrobe']); expect(g.see()).toBeNull();
    expect(g.run(62 * 60)).toBe('stuck'); g.guide.asked(); expect(g.run(10 * 60)).toBeUndefined();
  });
  it('says that a page is open when a sign is new', () => {
    const g = play('r2-here-is-there', ['walk', 'look', 'write'], ['r1-wardrobe']); expect(g.see({ page: true })?.id).toBe('equals');
    g.time.advance({ move: [0, 0], look: [0, 0], commands: [{ t: 'write', kind: 'equals', target: { on: 'surface', id: g.time.world.level.surfaces[0]!.id, u: 0, v: 0 }, ink: 1 }] });
    expect(g.see({ page: true })?.id).toBe('second'); expect(play('r3-seesaw', ['walk', 'look', 'write'], ['r1-wardrobe']).see({ page: true })?.id).toBe('double');
  });
  it('leads through the second room, one step at a time', () => {
    const g = play('r1-joint-effort', ['walk', 'look', 'write', 'edit', 'goal r1-joint-effort'], ['r1-wardrobe']), s = g.time.state, on = (id: string, face: '+z' | '+y'): Command => ({ t: 'write', kind: 'minus', target: { on: 'body', id, face, u: 0, v: 0 }, ink: 1 });
    expect(g.see()?.id).toBe('crate'); expect(g.run(1, [0, 0], [on('crate', '+z')])).toBe('mount');
    s.player.pos = [0, 0.9, -1.8]; expect(g.run(30)).toBe('table');
    expect(g.run(1, [0, 0], [{ t: 'freeze', on: true }, on('table', '+y')])).toBe('lift'); expect(g.run(30, [0, 0], [{ t: 'freeze', on: false }])).toBe('ride');
  });
  it('brings back the table that left alone', () => {
    const g = play('r1-joint-effort', ['walk', 'look', 'write', 'edit', 'goal r1-joint-effort'], ['r1-wardrobe']);
    expect(g.run(120, [0, 0], [{ t: 'write', kind: 'minus', target: { on: 'body', id: 'table', face: '+y', u: 0, v: 0 }, ink: 1 }])).toBe('gone');
  });
  it('does not call a plan that is still at work wrong', () => {
    const g = play('r1-joint-effort', ['walk', 'look', 'write', 'edit', 'goal r1-joint-effort'], ['r1-wardrobe']), s = g.time.state;
    s.player.pos = [s.bodies.table!.pos[0], s.bodies.table!.pos[1] + 1.4, s.bodies.table!.pos[2]]; g.run(30);
    const on = (id: string) => ({ t: 'write', kind: 'minus', target: { on: 'body', id, face: '+z', u: 0, v: 0 }, ink: 1 }) as const, said = new Set<string | undefined>();
    g.time.advance({ move: [0, 0], look: [0, 0], commands: [on('table'), on('crate')] }); for (let i = 0; i < 5 * 60; i++) said.add(g.run(1));
    expect([...said].filter(x => x === 'rewind' || x === 'stuck')).toEqual([]);
  });
});
