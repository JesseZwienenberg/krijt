import { describe, expect, it } from 'vitest';
import type { BodyDef, LevelData } from '../../src/contracts';
import { beamTop, pick } from '../../src/sim';
import { crate, game, hall, on, run, write } from './kit';

const slab = (min: [number, number, number], max: [number, number, number]) => ({ look: 'stone' as const, min, max });
const floor = slab([-20, -1, -20], [20, 0, 20]);

describe('Equilibrium: a pulley', () => {
  const rail = { min: 0.1, max: 6.1, maxSpeed: 1.2 };
  const pan = (id: string, x: number, y: number): BodyDef => ({ id, look: 'pan', at: [x, y, 0], size: [2.4, 0.2, 2.4], mass: 1, writable: false, rail });
  const level = (): LevelData => hall({ spawn: { at: [-0.7, 0.2, 0], yaw: 0 }, mechanisms: [{ type: 'pulley', id: 'p', a: 'mine', b: 'other' }], bodies: [
    pan('mine', 0, 0.1), pan('other', 6, 6.1), crate('trunk', [0.6, 0.6, 0], { mass: 3, strappedTo: 'mine' }), crate('four', [5.4, 6.6, 0], { mass: 4, writable: false, strappedTo: 'other' }), crate('one', [6.6, 6.6, 0], { mass: 1, writable: false, strappedTo: 'other' }),
  ] });
  it('balances at the bottom, rises at 1.2 m/s with −, and rests halfway once it is erased', () => {
    const t = game(level());
    run(t, 120); expect(t.state.bodies.mine!.pos[1]).toBeCloseTo(0.1, 6);
    write(t, 'minus', on('trunk')); run(t, 90);
    expect(t.state.bodies.mine!.vel[1]).toBeCloseTo(1.2, 6); expect(t.state.bodies.mine!.pos[1] + t.state.bodies.other!.pos[1]).toBeCloseTo(6.2, 6);
    run(t, 40); t.advance({ move: [0, 0], look: [0, 0], commands: [{ t: 'erase', sign: 1 }] }); run(t, 300);
    const y = t.state.bodies.mine!.pos[1]; expect(y).toBeGreaterThan(2); expect(y).toBeLessThan(5); expect(t.state.bodies.mine!.vel[1]).toBe(0);
    expect(t.state.player.pos[1]).toBeCloseTo(y + 0.1 + 0.85, 5);
  });
});

it('The Umbrella: 2.2 m without, 3.8 m with a crate that falls up', () => {
  const far = (umbrella: boolean): number => {
    const t = game(hall({ spawn: { at: [0, 2.4, 0], yaw: 0 }, solids: [floor, slab([-2, 0, -3], [2, 2.4, 2])], bodies: [crate('c', [0, 2.8, -0.8])] }));
    if (umbrella) { run(t, 1, { commands: [{ t: 'context' }] }); write(t, 'minus', on('c')); } else t.state.bodies.c!.pos = [9, 0.4, 0];
    let edge = 0;
    for (let i = 0; i < 400; i++) { const was = t.state.player.grounded; run(t, 1, { move: [0, 1] }); if (was && !t.state.player.grounded) edge = t.state.player.pos[2]; if (edge && t.state.player.grounded) break; }
    return edge - t.state.player.pos[2];
  };
  expect(far(false)).toBeCloseTo(2.2, 1); expect(Math.abs(far(true) - 3.84)).toBeLessThan(0.08);
});

describe('Ballast: a platform linked to a trunk with −', () => {
  const start = () => {
    const t = game(hall({ spawn: { at: [0, 0.2, 0], yaw: 0 }, bodies: [{ id: 'lift', look: 'platform', at: [0, 0.1, 0], size: [2.6, 0.2, 2.6], mass: 1, writable: true, rail: { min: 0.1, max: 8, maxSpeed: 3 } }, crate('trunk', [6, 0.4, 0], { mass: 3, fixedXZ: true }), crate('c', [0, 0.6, -0.85])] }));
    write(t, 'equals', on('lift')); write(t, 'equals', on('trunk')); return t;
  };
  it('hovers with you on it, sinks with a crate more, and rises when the crate falls up', () => {
    const t = start(); t.state.bodies.c!.pos = [9, 0.4, 9]; write(t, 'minus', on('trunk')); const y0 = t.state.bodies.lift!.pos[1]; run(t, 60); expect(t.state.bodies.lift!.pos[1]).toBeCloseTo(y0, 6);
    t.state.bodies.c!.pos = [0, 0.6, -0.85]; t.state.bodies.lift!.pos[1] += 3; t.state.bodies.trunk!.pos[1] += 3; t.state.player.pos[1] += 3; t.state.bodies.c!.pos[1] += 3;
    run(t, 1, { commands: [{ t: 'context' }] }); expect(t.state.player.holding).toBe('c'); run(t, 20); expect(t.state.bodies.lift!.vel[1]).toBeLessThan(-0.3);
    write(t, 'minus', on('c')); run(t, 60); expect(t.state.bodies.lift!.vel[1]).toBeGreaterThan(0.3); expect(t.state.player.grounded).toBe(true);
    run(t, 1, { commands: [{ t: 'context' }] }); run(t, 240); expect(t.state.bodies.lift!.vel[1]).toBe(0);
  });
});

describe('The Seesaw', () => {
  const level = hall({ spawn: { at: [5, 0, 5], yaw: 0 }, mechanisms: [{ type: 'seesaw', id: 's', pivot: [0, 3, 0], axis: 'x', notches: [1, 2, 3, 4], preload: { mass: 16, at: 2 }, tilt: 0.2, width: 1.4, side: 1.8 }], bodies: [crate('c', [4.1, 5, 1.7])] });
  it('does not move for a crate, and locks as a bridge for 8 × 4 = 16 × 2', () => {
    const t = game(level), beam = level.mechanisms[0]! as never;
    run(t, 200); expect(t.state.mechs.s).toEqual({ active: false, value: -1 }); expect(t.state.bodies.c!.pos[1]).toBeCloseTo(beamTop(beam, -1, 4) + 0.4, 3);
    write(t, 'double', on('c')); run(t, 240); expect(t.state.mechs.s).toEqual({ active: true, value: 0 }); expect(t.state.bodies.c!.pos[1]).toBeCloseTo(3.8, 3);
    t.state.player.pos = [3, 3.9, 0]; run(t, 60); expect(t.state.player.pos[1]).toBeCloseTo(3.85, 3);
  });
  it('comes into balance whoever stands on the plank', () => {
    for (const x of [-3, 3]) {
      const t = game(level), beam = level.mechanisms[0]! as never; run(t, 200); t.state.player.pos = [x, beamTop(beam, -1, x) + 0.86, 0]; run(t, 10);
      write(t, 'double', on('c')); run(t, 240); expect(t.state.mechs.s).toEqual({ active: true, value: 0 }); expect(t.state.player.pos[1]).toBeCloseTo(3.85, 2);
    }
  });
  it('tips over for too much', () => { const t = game(level); run(t, 100); t.state.bodies.c!.scale = 1; t.world.body.c!.mass = 2; write(t, 'double', on('c')); run(t, 300); expect(t.state.mechs.s).toEqual({ active: false, value: 1 }); t.world.body.c!.mass = 1; });
});

it('a zone with `fits` does not count a player who is too big', () => {
  const t = game(hall({ spawn: { at: [0, 0, 0], yaw: 0 }, mechanisms: [{ type: 'zone', id: 'any', min: [-2, 0, -2], max: [2, 4, 2], who: 'player' }, { type: 'zone', id: 'fit', min: [-2, 0, -2], max: [2, 4, 2], who: 'player', fits: 1 }] }));
  run(t, 2); expect([t.state.mechs.any!.active, t.state.mechs.fit!.active]).toEqual([true, true]);
  t.state.player.scale = 2; t.state.player.pos[1] = 1.7; run(t, 2); expect([t.state.mechs.any!.active, t.state.mechs.fit!.active]).toEqual([true, false]);
});

it('a barricade breaks at its speed and not below', () => {
  for (const [v, breaks] of [[20, true], [15, false]] as const) {
    const t = game(hall({ mechanisms: [{ type: 'barricade', id: 'b', min: [-1, 0, -5.2], max: [1, 2, -5], speed: 18 }], bodies: [crate('c', [0, 1, -2])] }));
    t.state.bodies.c!.vel = [0, 0, -v]; const ev = run(t, 40); expect(ev.some(e => e.t === 'broke')).toBe(breaks); expect(t.state.bodies.c!.pos[2] < -5).toBe(breaks);
  }
});

it('closing a doorway puts back what stood in it', () => {
  const t = game(hall({ solids: [floor, { look: 'wall', min: [-9, 0, -4], max: [9, 6, -3] }, { look: 'wall', min: [-9, 0, 6], max: [9, 6, 7] }], surfaces: [{ id: 'a', at: [0, 2, -3], normal: '+z', up: '+y', size: [4, 4] }, { id: 'b', at: [0, 2, 6], normal: '-z', up: '+y', size: [4, 4] }] }));
  for (const id of ['a', 'b']) write(t, 'equals', { on: 'surface', id, u: 0, v: -2 });
  t.state.player.pos = [0, 0.85, -2.9]; t.advance({ move: [0, 0], look: [0, 0], commands: [{ t: 'erase', sign: 1 }] });
  expect(t.state.signs).toHaveLength(0); expect(t.state.player.pos[2]).toBeCloseTo(-2.75, 3);
});
it('refuses a mouth that does not fit on its paper', () => {
  const t = game(hall({ surfaces: [{ id: 'a', at: [0, 2, -3], normal: '+z', up: '+y', size: [2, 3] }, { id: 'b', at: [0, 2, 6], normal: '-z', up: '+y', size: [4, 5] }] }));
  for (const id of ['a', 'b']) write(t, 'equals', { on: 'surface', id, u: 0, v: 0 });
  expect(write(t, 'double', { on: 'surface', id: 'a', u: 0, v: 0 })).toContainEqual({ t: 'refused', why: 'no-room', id: 'a' });
  expect(write(t, 'double', { on: 'surface', id: 'b', u: 0, v: 0 })[0]).toMatchObject({ t: 'wrote' });
});
it('a joined pair is one body: too heavy to lift, and writing = or ×2 on what you carry makes you drop it', () => {
  for (const kind of ['equals', 'double'] as const) {
    const t = game(hall({ bodies: [crate('a', [0, 0.4, -0.8]), crate('b', [5, 0.4, 0])] }));
    run(t, 1, { commands: [{ t: 'context' }] }); expect(t.state.player.holding).toBe('a');
    write(t, kind, on('a')); if (kind === 'equals') write(t, kind, on('b'));
    run(t, 5); expect(t.state.player.holding).toBeNull(); run(t, 1, { commands: [{ t: 'context' }] }); expect(t.state.player.holding).toBeNull();
  }
});
it('taps go through an open doorway and through glass', () => {
  const t = game(hall({ signs: ['equals', 'double'], solids: [floor, { look: 'wall', min: [-9, 0, -4], max: [9, 6, -3] }, { look: 'glass', min: [-9, 0, -2], max: [9, 6, -1.9] }, { look: 'wall', min: [19, 0, -9], max: [20, 6, 9] }], bodies: [crate('far', [15, 1.1, 0])], surfaces: [{ id: 'a', at: [0, 2, -3], normal: '+z', up: '+y', size: [4, 4] }, { id: 'b', at: [19, 2, 0], normal: '-x', up: '+y', size: [4, 4] }] }));
  const look = () => pick(t.world, t.state, [0, 1.1, 0], [0, 0, -1]);
  expect(look()).toMatchObject({ kind: 'target', through: 0, target: { on: 'surface', id: 'a' } });
  write(t, 'equals', { on: 'surface', id: 'a', u: 0, v: -0.2 }); write(t, 'equals', { on: 'surface', id: 'b', u: 0, v: -0.2 });
  expect(look()).toMatchObject({ kind: 'target', through: 1, target: { on: 'body', id: 'far', face: '+x' }, dist: expect.closeTo(6.6, 2) });
  // With only a bare wall behind it, the tap means the paper around the mouth.
  t.state.bodies.far!.pos = [15, 1.1, 6]; expect(look()).toMatchObject({ kind: 'target', through: 0, target: { on: 'surface', id: 'a' } });
});
