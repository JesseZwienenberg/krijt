import { describe, expect, it } from 'vitest';
import type { V3 } from '../../src/contracts';
import { LEVELS, levelById, PLACES, roomsDone, route } from '../../src/content';
import { LINES } from '../../src/content/lines';
import { paper, Pilot, thing } from '../../src/content/pilot';
import { SOLUTIONS } from '../../src/content/solutions';
import { NOTES } from '../../src/content/story';
import { Teacher } from '../../src/content/teacher';
import { compile, start, Timeline } from '../../src/sim';

const ALL = [...LEVELS, ...PLACES];
const watched = (id: string, play: (p: Pilot, said: string[]) => void): { said: string[]; t: Teacher } => {
  const p = new Pilot(levelById(id)!), t = new Teacher(), said: string[] = [], tick = p.tick.bind(p);
  t.enter();
  p.tick = i => { const n = p.events.length; tick(i); const l = t.see(p.world, p.s, p.events.slice(n)); if (l) said.push(l); };
  play(p, said);
  return { said, t };
};

describe('the world', () => {
  it('every exit leads somewhere, and the puzzles follow each other', () => {
    for (const l of ALL) for (const x of l.exits) if (x.to !== 'credits') expect(levelById(x.to), `${l.id} → ${x.to}`).toBeDefined();
    LEVELS.forEach((l, i) => { if (LEVELS[i + 1]?.room === l.room) expect(l.exits[0]!.to).toBe(LEVELS[i + 1]!.id); else expect(l.exits[0]!.to).toBe('hall'); });
  });
  it('the hall becomes the finale after three rooms', () => {
    const done = new Set(['r1-equilibrium', 'r2-ballast']), solved = (id: string): boolean => done.has(id);
    expect(roomsDone(solved)).toBe(2); expect(route('hall', solved)).toBe('hall');
    done.add('r3-ceiling-exam'); expect(route('hall', solved)).toBe('finale');
  });
  it('ids are unique and mechanisms refer to things that exist', () => {
    expect(new Set(ALL.map(l => l.id)).size).toBe(ALL.length);
    for (const l of ALL) {
      const ids = new Set(l.mechanisms.map(m => m.id));
      if (l.solvedBy) expect(ids).toContain(l.solvedBy);
      for (const m of l.mechanisms) if (m.type === 'door') for (const n of m.needs) expect(ids).toContain(n);
      for (const x of l.exits) for (const n of x.needs ?? []) expect(ids).toContain(n);
    }
  });
  it('papers, boards and notes lie on a wall and not inside one', () => {
    for (const l of ALL) for (const f of [...l.surfaces, l.board, ...(l.proof ? [l.proof] : []), ...(l.notes ?? [])]) {
      const i = 'xyz'.indexOf(f.normal[1]!), s = f.normal[0] === '+' ? 1 : -1;
      const inside = (d: number): boolean => { const p = [...f.at] as V3; p[i]! += d * s; const doors = l.mechanisms.filter(m => m.type === 'door'); return [...l.solids, ...doors].some(b => p.every((n, j) => n > b.min[j]! && n < b.max[j]!)); };
      expect(inside(-0.08), `${l.id}: nothing behind ${JSON.stringify(f.at)}`).toBe(true);
      expect(inside(0.08), `${l.id}: ${JSON.stringify(f.at)} is inside something`).toBe(false);
    }
  });
  it('all six margin notes can be found', () => { expect(ALL.flatMap(l => (l.id === 'finale' ? [] : l.notes ?? [])).map(n => n.note).sort()).toEqual(Object.keys(NOTES).sort()); });
});

describe('Mr. Kwast', () => {
  it('has at least 50 different things to say', () => { const all = Object.values(LINES).flat(); expect(new Set(all).size).toBe(all.length); expect(all.length).toBeGreaterThanOrEqual(50); });
  it('grades', () => {
    const play = SOLUTIONS.find(s => s.level === 'r1-equilibrium')!.play, l = levelById('r1-equilibrium')!;
    expect(watched(l.id, play).t.grade(l, 1)).toBe('Elegant.');
    expect(watched(l.id, play).t.grade(l, 2)).toBe('Sloppy. But correct.');
    expect(watched(l.id, p => p.write('minus', thing('four'))).t.grade(l, 1)).toBe('That is not what I meant. Full marks.');
  });
  it('notices a table that left, and does not talk all the time', () => {
    const { said } = watched('r1-joint-effort', p => { p.write('minus', thing('table', '+y')).wait(600); });
    expect(said).toContain(LINES.tableGone[0]); expect(said.length).toBeLessThan(3);
  });
  it('has a line for the ways that nobody intended', () => {
    const play = (name: string) => SOLUTIONS.find(s => s.name === name)!.play;
    expect(watched('r2-endless-fall', play('in person')).said).toContain(LINES.smashYou[0]);
    const lift = watched('r2-ballast', play('turn the lift around'));
    expect(lift.said).toContain(LINES.liftOff[0]); expect(lift.t.grade(levelById('r2-ballast')!, 3)).toBe(LINES.own[0]);
  });
  it('says that a slow shot was too slow, and does not thank you for it', () => {
    const shoot = (speed: number) => watched('r2-endless-fall', p => {
      p.walk(-2.9, -0.5).toward(-2.9, -1.7).pick('crate').write('equals', paper('floor'), paper('ceiling')).walk(-2.15, 0).face(-Math.PI / 2).drop();
      p.until(s => s.bodies.crate!.vel[1] < -speed).move(p.sign('equals'), 1, paper('wall')).wait(200);
    }).said;
    for (const v of [13, 15, 17]) { expect(shoot(v)).toContain(LINES.bent[0]); expect(shoot(v)).not.toContain(LINES.dropped[0]); }
    expect(shoot(19)).not.toContain(LINES.bent[0]);
  });
  it('explains why a linked crate cannot be lifted, and only to someone who stands there', () => {
    const near = watched('r2-twins', p => { p.walk(-0.3, 1.38).write('equals', thing('mine'), thing('twin', '-x')).face(0).wait(700); }).said, line = LINES.pairHeavy[0];
    expect(near).toContain(line);
    expect(watched('r2-twins', p => { p.walk(-0.3, 1.38).face(0).wait(700); }).said).not.toContain(line);
    expect(watched('r2-twins', SOLUTIONS.find(s => s.level === 'r2-twins')!.play).said).not.toContain(line);
  });
  it('says in Ballast that the gate is open, and why you sink when the crate loses its −', () => {
    const { said } = watched('r2-ballast', (p, soFar) => {
      p.walk(0, -0.75).write('equals', thing('platform', '+y', 0, 0.55)).walk(0.8, 1.2).write('equals', thing('trunk')).write('minus', thing('trunk')).until(s => s.bodies.platform!.pos[1] > -0.09);
      p.walk(0, 1.4).walk(-1.6, 1.4).toward(-1.7, 0.4).pick('crate').walk(0, 0.2).walk(0, -1.4).face(0).until(s => s.mechs.key!.active).wait(20);
      expect(soFar).not.toContain(LINES.oneTooMany[0]);
      p.write('minus', thing('crate')).until(s => s.bodies.platform!.pos[1] > -3.6).erase(p.sign('minus', 1)).wait(120);
    });
    expect(said).toContain(LINES.keyDone[0]); expect(said).toContain(LINES.oneTooMany[0]);
    expect(watched('r2-ballast', SOLUTIONS.find(s => s.level === 'r2-ballast')!.play).said).not.toContain(LINES.oneTooMany[0]);
  });
  it('does not mention the table that left when you no longer need it', () => {
    const { said } = watched('r1-joint-effort', SOLUTIONS.find(s => s.level === 'r1-joint-effort')!.play);
    expect(said).not.toContain(LINES.tableGone[0]);
  });
  it('says what holds in every room only once', () => {
    const t = new Teacher();
    t.enter(); expect(t.say('carry')).not.toBeNull(); expect(t.say('hover')).toBeNull();
    t.enter(); expect(t.say('carry')).toBeNull(); expect(t.say('hover')).not.toBeNull();
  });
  it('answers every try to join a wall and a crate', () => {
    const { said } = watched('r2-here-is-there', p => { for (let i = 0; i < 2; i++) p.write('equals', thing('crate'), { on: 'surface', id: 'wall', u: 0, v: 0 }); });
    expect(said.filter(l => l === 'Apples and walls.').length).toBeGreaterThan(0);
  });
});

describe('the hall', () => {
  it('furniture dropped where it hangs cannot leave the hollow', () => {
    const p = new Pilot(levelById('finale')!);
    for (const id of ['bookcase', 'cabinet', 'bench']) p.erase(p.s.signs.find(g => g.kind === 'minus' && g.a.id === id)!.id);
    p.wait(180);
    p.walk(0, 2).walk(0, -9, { push: true, limit: 2000 }).walk(-3, -2.4).walk(3, -2.4, { push: true, limit: 2000 });
    for (const id of ['bookcase', 'cabinet', 'bench']) { expect(p.s.bodies[id]!.pos[2]).toBeGreaterThan(-4.7); expect(Math.abs(p.s.bodies[id]!.pos[0])).toBeLessThan(0.2); }
  });
  it('cannot be ended early', () => {
    const p = new Pilot(levelById('hall')!), n = p.s.signs.length;
    p.erase(1);
    expect(p.s.signs.length).toBe(n); expect(p.had('refused')).toBe(true);
  });
  it('says why two pieces that touch do not move, and only then', () => {
    const line = LINES.together[0], up = (p: Pilot): Pilot => p.write('equals', paper('tall-east', 0, -2.5), paper('tall-south', 0, -2.5)).write('minus', paper('tall-south', 0, -1.4)).walk(3, 4.6).walk(3, 8).until(s => s.player.grounded).walk(1.8, 3).walk(-1.4, 2.6);
    for (const [first, from] of [['cabinet', -1.4], ['bench', 0.6]] as const) {
      const { said } = watched('finale', p => { up(p).walk(-1.4, from).walk(0, from).wait(600); for (let i = 0; i < 300; i++) p.face(0).tick({ move: [0, 1] }); });
      expect(said, first).toContain(line); expect(said).not.toContain(LINES.heavy[0]);
    }
    expect(watched('finale', p => SOLUTIONS.find(q => q.name === 'the stairs you planned')!.play(p)).said).not.toContain(line);
  });
  it('without stairs the open door stays out of reach', () => {
    const p = new Pilot(levelById('finale')!).erase(1).wait(200);
    expect(p.s.signs).toEqual([]);
    p.walk(0, 0).walk(0, -9.7, { push: true }).wait(60);
    expect(p.s.mechs.front!.active).toBe(false);
  });
});

describe('the corridor', () => {
  const there = (): Pilot => new Pilot(levelById('corridor')!, new Timeline(compile(levelById('corridor')!), start(compile(levelById('corridor')!), ['r1-equilibrium', 'r2-ballast'])));
  it('never lets you reach the last door while you look at it', () => {
    const p = there().face(0);
    for (let i = 0; i < 60 * 60; i++) p.tick({ move: [0, 1] });
    expect(p.s.exited).toBeNull();
  });
  it('gives in when you walk backwards', () => {
    const p = there().walk(0, -14).face(Math.PI);
    for (let i = 0; i < 60 * 30 && !p.s.exited; i++) p.tick({ move: [0, -1] });
    expect(p.s.exited).toBe('last');
  });
  it('opens the rooms one after another', () => {
    const fresh = new Pilot(levelById('corridor')!);
    fresh.walk(0, -8).walk(-3, -8, { push: true });
    expect(fresh.s.exited).toBeNull();
    fresh.walk(0, -2.6).leave(4, -2.6);
    const p = there().wait(90).walk(0, -8).leave(-4, -8);
    expect(p.s.exited).toBe('room-2');
  });
});
