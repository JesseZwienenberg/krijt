import { describe, expect, it } from 'vitest';
import { bodyMass, bodyScale, contextAction } from '../../src/sim';
import { crate, game, hall, on, run, write } from './kit';

const vy = (t: ReturnType<typeof game>, id: string) => t.state.bodies[id]!.vel[1];

describe('gravity', () => {
  it('is 10 m/s² down, and up with −', () => {
    const t = game(hall({ bodies: [crate('a', [3, 10, 0]), crate('b', [6, 10, 0])] }));
    write(t, 'minus', on('b'));
    run(t, 29);
    expect(vy(t, 'a')).toBeCloseTo(-5, 6);
    expect(vy(t, 'b')).toBeCloseTo(5, 6);
  });
  it('never makes anything faster than 30 m/s', () => {
    const t = game(hall({ bodies: [crate('a', [3, 900, 0])] }));
    run(t, 300);
    expect(vy(t, 'a')).toBeCloseTo(-30, 6);
  });
  it('is one third for the player holding a crate with −', () => {
    const t = game(hall({ spawn: { at: [0, 0, 0], yaw: 0 }, bodies: [crate('a', [0, 0.4, -0.8])] }));
    t.advance({ move: [0, 0], look: [0, 0], commands: [{ t: 'context' }] });
    expect(t.state.player.holding).toBe('a');
    t.state.player.pos[1] = 12;
    write(t, 'minus', on('a'));
    run(t, 29);
    expect(t.state.player.vel[1]).toBeCloseTo(-10 / 3 / 2, 5);
  });
});

describe('×2', () => {
  it('doubles the size, makes it 8 times as heavy, and keeps it on the floor', () => {
    const t = game(hall({ bodies: [crate('a', [3, 0.4, 0])] }));
    write(t, 'double', on('a'));
    expect(bodyScale(t.state, 'a')).toBe(2);
    expect(bodyMass(t.world, t.state, 'a')).toBe(8);
    run(t, 10);
    expect(t.state.bodies.a!.pos[1]).toBeCloseTo(0.8, 6);
  });
  it('is refused where the object would not fit', () => {
    const t = game(hall({ bodies: [crate('a', [3, 0.4, 0])], solids: [{ look: 'floor', min: [-20, -1, -20], max: [20, 0, 20] }, { look: 'ceiling', min: [-20, 1.2, -20], max: [20, 2, 20] }] }));
    expect(write(t, 'double', on('a'))).toContainEqual({ t: 'refused', why: 'no-room', id: 'a' });
    expect(t.state.signs).toHaveLength(0);
  });
});

describe('= on objects', () => {
  it('makes a crate and a crate with − hover', () => {
    const t = game(hall({ bodies: [crate('a', [3, 10, 0]), crate('b', [6, 5, 0])] }));
    write(t, 'equals', on('a')); write(t, 'equals', on('b')); write(t, 'minus', on('b'));
    run(t, 300);
    const y = t.state.bodies.a!.pos[1];
    run(t, 60);
    expect(t.state.bodies.a!.pos[1]).toBe(y);
  });
  it('blocks both when one is blocked', () => {
    const t = game(hall({ bodies: [crate('a', [3, 0.4, 0]), crate('b', [6, 5, 0])] }));
    t.advance({ move: [0, 0], look: [0, 0], commands: [{ t: 'write', kind: 'equals', target: on('a'), ink: 0 }, { t: 'write', kind: 'equals', target: on('b'), ink: 0 }] });
    run(t, 60);
    expect(t.state.bodies.b!.pos[1]).toBeCloseTo(5, 9);
  });
  it('makes a pushed crate move its twin by the same distance', () => {
    const t = game(hall({ bodies: [crate('a', [0, 0.4, -2]), crate('b', [6, 0.4, 3])] }));
    write(t, 'equals', on('a')); write(t, 'equals', on('b'));
    run(t, 90, { move: [0, 1] });
    const da = t.state.bodies.a!.pos[2] + 2, db = t.state.bodies.b!.pos[2] - 3;
    expect(da).toBeLessThan(-1);
    expect(db).toBeCloseTo(da, 9);
  });
});

describe('forces add', () => {
  const well = (extra = {}) => hall({ spawn: { at: [0, 1.6, 0], yaw: 0 }, bodies: [crate('table', [0, 1.2, 0], { mass: 1.5 }), crate('c', [0, 0.4, 0])], ...extra });
  it('1.5 up does not lift the player, 2.5 up does', () => {
    const t = game(well());
    write(t, 'minus', on('table'));
    run(t, 60);
    expect(t.state.player.pos[1]).toBeCloseTo(2.45, 6);
    write(t, 'minus', on('c'));
    run(t, 60);
    // 0.5 up on 4.5 crates: 1.11 m/s² during one second.
    expect(t.state.player.vel[1]).toBeCloseTo((10 * 0.5) / 4.5 * (61 / 60), 2);
  });
});

describe('the player', () => {
  it('walks at 3.2 m/s and drifts 2.2 m from a height of 2.4 m', () => {
    const t = game(hall({ spawn: { at: [0, 2.4, 0], yaw: 0 }, solids: [{ look: 'floor', min: [-20, -1, -20], max: [20, 0, 20] }, { look: 'floor', min: [-2, 0, -3], max: [2, 2.4, 2] }] }));
    run(t, 40, { move: [0, 1] });
    expect(t.state.player.vel[2]).toBeCloseTo(-3.2, 9);
    let edge = 0;
    for (let i = 0; i < 200; i++) { const was = t.state.player.grounded; run(t, 1, { move: [0, 1] }); if (was && !t.state.player.grounded) edge = t.state.player.pos[2]; if (edge && t.state.player.grounded) break; }
    expect(edge - t.state.player.pos[2]).toBeGreaterThan(2.1);
    expect(edge - t.state.player.pos[2]).toBeLessThan(2.3);
  });
  it('pushes mass 2 but not mass 8, and lifts mass 1 but not mass 2', () => {
    for (const [mass, moves] of [[1, true], [2, true], [2.1, false], [8, false]] as const) {
      const t = game(hall({ bodies: [crate('a', [0, 0.4, -1], { mass })] }));
      expect(!!contextAction(t.world, t.state)).toBe(mass <= 1);
      run(t, 40, { move: [0, 1] });
      expect(t.state.bodies.a!.pos[2] < -1.01).toBe(moves);
    }
  });
  it('steps up 0.45 m but not more', () => {
    for (const [h, up] of [[0.4, true], [0.45, true], [0.5, false]] as const) {
      const t = game(hall({ solids: [{ look: 'floor', min: [-20, -1, -20], max: [20, 0, 20] }, { look: 'stone', min: [-2, 0, -9], max: [2, h, -1] }] }));
      run(t, 60, { move: [0, 1] });
      expect(t.state.player.pos[1] > 1).toBe(up);
    }
  });
});

describe('chalk', () => {
  it('costs one piece per sign, a complete = counts as one, and erasing returns it', () => {
    const t = game(hall({ chalk: 1, bodies: [crate('a', [3, 0.4, 0]), crate('b', [6, 0.4, 0])] }));
    write(t, 'equals', on('a'));
    expect(write(t, 'equals', on('b'))[0]).toMatchObject({ t: 'wrote', complete: true });
    expect(write(t, 'minus', on('b'))).toContainEqual({ t: 'refused', why: 'no-chalk', id: 'b' });
    t.advance({ move: [0, 0], look: [0, 0], commands: [{ t: 'erase', sign: 1 }] });
    expect(write(t, 'minus', on('b'))[0]).toMatchObject({ t: 'wrote' });
  });
  it('does not join a wall to a crate', () => {
    const t = game(hall({ surfaces: [{ id: 's', at: [0, 1, -9], normal: '+z', up: '+y', size: [3, 3] }], bodies: [crate('a', [3, 0.4, 0])] }));
    write(t, 'equals', on('a'));
    expect(write(t, 'equals', { on: 'surface', id: 's', u: 0, v: 0 })).toContainEqual({ t: 'refused', why: 'mixed-pair', id: 's' });
  });
});
