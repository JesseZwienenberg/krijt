import { describe, expect, it } from 'vitest';
import type { Dir, LevelData, SimEvent, Surface, V3 } from '../../src/contracts';
import { bodyScale, DIRS } from '../../src/sim';
import { crate, game, hall, run, write } from './kit';

/** Six sheets of paper, one on each inside of a closed hall. */
const S = 10;
const sheet = (n: Dir): Surface => ({ id: n, at: DIRS[n].map((c, i) => (i === 1 ? (c ? (c > 0 ? 0 : S) : 4) : -c * S)) as V3, normal: n, up: n[1] === 'y' ? '-z' : '+y', size: [8, 8] });
const ALL: Dir[] = ['+x', '-x', '+y', '-y', '+z', '-z'];
const closed = (o: Partial<LevelData> = {}): LevelData => hall({
  bounds: { min: [-S, 0, -S], max: [S, S, S] },
  solids: [
    { look: 'floor', min: [-S - 1, -1, -S - 1], max: [S + 1, 0, S + 1] }, { look: 'ceiling', min: [-S - 1, S, -S - 1], max: [S + 1, S + 1, S + 1] },
    { look: 'wall', min: [-S - 1, 0, -S - 1], max: [-S, S, S + 1] }, { look: 'wall', min: [S, 0, -S - 1], max: [S + 1, S, S + 1] }, { look: 'wall', min: [-S, 0, -S - 1], max: [S, S, -S] }, { look: 'wall', min: [-S, 0, S], max: [S, S, S + 1] },
  ], surfaces: ALL.map(sheet), ...o,
});
const at = (id: Dir) => ({ on: 'surface' as const, id, u: 0, v: id[1] === 'y' ? 0 : -4 });
const door = (t: ReturnType<typeof game>, a: Dir, b: Dir) => { expect(write(t, 'equals', at(a))[0]?.t).toBe('wrote'); expect(write(t, 'equals', at(b))[0]).toMatchObject({ t: 'wrote', complete: true }); };
const passes = (ev: SimEvent[], who: string) => ev.filter(e => e.t === 'passed' && e.who === who);

describe('every pair of surfaces, for a thrown crate', () => {
  for (const a of ALL) for (const b of ALL) if (a !== b) it(`${a} to ${b} keeps the speed`, () => {
    const t = game(closed({ bodies: [crate('c', [5, 5, 5])] }));
    door(t, a, b);
    const s = sheet(a), c = t.state.bodies.c!, high = a[1] === 'y' ? 0 : -2.9 + 0.1;
    c.pos = s.at.map((n, i) => n + DIRS[a][i]! * 1.2 + (i === 1 ? high : 0)) as V3; c.vel = DIRS[a].map(n => -n * 9) as V3;
    let before = 0; const ev: SimEvent[] = [];
    for (let i = 0; i < 40 && !passes(ev, 'c').length; i++) { before = Math.hypot(...c.vel); ev.push(...run(t, 1)); }
    expect(passes(ev, 'c')).toHaveLength(1);
    const now = t.state.bodies.c!.vel;
    expect(Math.abs(Math.hypot(...now) - before)).toBeLessThan(0.18);
    expect(now.reduce((n, v, i) => n + v * DIRS[b][i]!, 0)).toBeGreaterThan(7);
  });
});

describe('every pair of surfaces, for the player', () => {
  for (const a of ALL) for (const b of ALL) if (a !== b) it(`${a} to ${b}`, () => {
    const t = game(closed()); door(t, a, b);
    const s = sheet(a), p = t.state.player, n = DIRS[a];
    p.pos = s.at.map((c, i) => c + n[i]! * 1.3) as V3; if (a[1] !== 'y') p.pos[1] = 0.85;
    p.vel = n.map(c => -c * 7) as V3; if (a[1] !== 'y') { p.yaw = Math.atan2(n[0], n[2]); }
    const ev: SimEvent[] = []; for (let i = 0; i < 60 && !passes(ev, 'player').length; i++) ev.push(...run(t, 1, { move: a[1] === 'y' ? [0, 0] : [0, 1] }));
    expect(passes(ev, 'player')).toHaveLength(1);
    const q = t.state.player.pos, o = sheet(b), d = q.reduce((k, c, i) => k + (c - o.at[i]!) * DIRS[b][i]!, 0);
    expect(d).toBeGreaterThan(-0.01); expect(d).toBeLessThan(1.1);
    // And afterwards nobody is stuck in a wall.
    run(t, 200); for (const i of [0, 2]) expect(Math.abs(t.state.player.pos[i]!)).toBeLessThan(S + 0.01);
  });
});

describe('×2 on a doorway', () => {
  const thrown = (from: Dir, to: Dir) => { const t = game(closed({ bodies: [crate('c', [5, 5, 5])] })); door(t, from, to); write(t, 'double', at('+x')); const c = t.state.bodies.c!, n = DIRS[from]; c.pos = sheet(from).at.map((x, i) => x + n[i]! * 0.6) as V3; c.pos[1] = 1; c.vel = n.map(x => -x * 6) as V3; run(t, 8); return t; };
  it('makes what leaves through it twice as big and twice as fast', () => { const t = thrown('-x', '+x'); expect(bodyScale(t.state, 'c')).toBe(2); expect(t.state.bodies.c!.vel[0]).toBeCloseTo(12, 1); });
  it('makes what enters through it half as big and half as fast', () => { const t = thrown('+x', '-x'); expect(bodyScale(t.state, 'c')).toBe(0.5); expect(t.state.bodies.c!.vel[0]).toBeCloseTo(-3, 1); });
  it('is undone by going back', () => {
    const t = game(closed()); door(t, '-x', '+x'); write(t, 'double', at('+x')); const p = t.state.player;
    p.pos = [S - 0.6, 0.85, 0]; p.yaw = -Math.PI / 2;
    let ev = run(t, 30, { move: [0, 1] }); expect(passes(ev, 'player')).toHaveLength(1); expect(t.state.player.scale).toBe(2);
    run(t, 40, { move: [0, 1] }); ev = run(t, 120, { move: [0, -1] }); expect(passes(ev, 'player').length).toBeGreaterThan(0); expect(t.state.player.scale).toBe(1);
  });
  it('is solid for whoever would become too big', () => {
    const t = game(closed()); door(t, '-x', '+x'); write(t, 'double', at('+x')); const p = t.state.player; p.scale = 2; p.pos = [S - 1.5, 1.7, 0]; p.yaw = -Math.PI / 2;
    expect(passes(run(t, 60, { move: [0, 1] }), 'player')).toHaveLength(0); expect(t.state.player.pos[0]).toBeLessThan(S - 0.49);
  });
});

it('− on a doorway reverses the gravity of the player and what they carry, and going back undoes it', () => {
  const t = game(closed({ bodies: [crate('c', [S - 1.6, 0.4, 0])] })); door(t, '-x', '+x'); write(t, 'minus', at('-x'));
  const p = t.state.player; p.pos = [S - 2.5, 0.85, 0]; p.yaw = -Math.PI / 2;
  run(t, 1, { commands: [{ t: 'context' }] }); expect(t.state.player.holding).toBe('c');
  const ev = run(t, 60, { move: [0, 1] }); expect(passes(ev, 'player')[0]).toMatchObject({ flipped: true });
  expect(t.state.player.grav).toBe(-1); expect(t.state.bodies.c!.grav).toBe(-1);
  run(t, 200); expect(t.state.player.grounded).toBe(true); expect(t.state.player.pos[1]).toBeCloseTo(S - 0.85, 3);
});

it('a crate between a floor and a ceiling mouth falls faster and faster, up to 30 m/s', () => {
  const t = game(closed({ bodies: [crate('c', [0.3, 4, 0.2])] })); door(t, '+y', '-y');
  const ev = run(t, 120); expect(passes(ev, 'c').length).toBeGreaterThan(1); expect(t.state.bodies.c!.vel[1]).toBeCloseTo(-20.2, 0);
  run(t, 200); expect(t.state.bodies.c!.vel[1]).toBe(-30);
});

it('something on the other side blocks what comes through', () => {
  const t = game(closed({ bodies: [crate('c', [S - 1.2, 0.4, 0]), crate('wall', [-S + 0.4, 0.4, 0], { mass: 8 })] })); door(t, '-x', '+x');
  const p = t.state.player; p.pos = [S - 2.2, 0.85, 0]; p.yaw = -Math.PI / 2; run(t, 90, { move: [0, 1] });
  expect(t.state.bodies.c!.pos[0]).toBeCloseTo(S - 0.4, 2);
});

it('passing is exact when time runs backwards', () => {
  const t = game(closed({ bodies: [crate('c', [0.3, 4, 0.2])] })); door(t, '+y', '-y'); const seen = [];
  for (let i = 0; i < 200; i++) { seen.push(structuredClone(t.state)); run(t, 1, { move: [0.3, 1] }); }
  while (seen.length) { t.back(); expect(t.state).toEqual(seen.pop()); }
});

it('keeps whatever falls for ever, however small and fast', () => {
  for (const scale of [1, 0.5, 0.25]) for (let z = -0.7; z <= 0.7; z += 0.1) {
    const t = game(closed({ bodies: [crate('c', [0, 4 + z, z])] })); t.state.bodies.c!.scale = scale;
    write(t, 'equals', { on: 'surface', id: '+y', u: 0, v: 0 }); write(t, 'equals', { on: 'surface', id: '-y', u: 0, v: 0 });
    for (let i = 0; i < 900; i++) { run(t, 1); const y = t.state.bodies.c!.pos[1]; if (y < -0.6 || y > S + 0.6) throw new Error(`size ${scale}, z ${z}: lost at ${y} after ${i} ticks`); }
    expect(t.state.bodies.c!.vel[1]).toBeLessThan(-20);
  }
});
