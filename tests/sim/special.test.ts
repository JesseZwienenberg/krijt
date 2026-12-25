import { describe, expect, it } from 'vitest';
import type { V3 } from '../../src/contracts';
import { compile, IDLE, start, Timeline, whyNot } from '../../src/sim';
import { crate, hall, on, run, write } from './kit';

const corridor = hall({
  solids: [{ look: 'floor', min: [-20, -1, -20], max: [20, 0, 20] }],
  bodies: [{ id: 'end', look: 'endwall', at: [0, 1.5, -6], size: [6, 3, 0.2], mass: 1, writable: false }],
  mechanisms: [{ type: 'shy', id: 'shy', body: 'end', exit: 'last', toward: '-z', far: 9, period: 3, grow: 1.5, shrink: 1 }],
  exits: [{ id: 'last', min: [-0.5, 0, -5.9], max: [0.5, 2, -5.7], to: 'hall' }],
});
const gap = (t: Timeline): number => t.state.player.pos[2] - t.state.bodies.end!.pos[2];

describe('the shy corridor', () => {
  it('grows while you walk towards the door and look at it, forever, in a small world', () => {
    const t = new Timeline(compile(corridor)); let last = gap(t), jumps = 0;
    for (let i = 0; i < 1200; i++) { jumps += run(t, 1, { move: [0, 1] }).filter(e => e.t === 'jumped').length; expect(gap(t)).toBeGreaterThanOrEqual(last - 1e-9); last = gap(t); }
    expect(jumps).toBeGreaterThan(5); expect(gap(t)).toBeCloseTo(12, 1); expect(Math.abs(t.state.player.pos[2])).toBeLessThan(18); expect(t.state.exited).toBeNull();
  });
  it('comes to meet you when you walk backwards', () => {
    const t = new Timeline(compile(corridor)); run(t, 60, { move: [0, 1] }); run(t, 1, { look: [Math.PI, 0] });
    let n = 0; while (!t.state.exited && n++ < 900) run(t, 1, { move: [0, -1] });
    expect(t.state.exited).toBe('last');
  });
  it('rewinds exactly over a jump', () => {
    const t = new Timeline(compile(corridor)); run(t, 200, { move: [0, 1] }); const at = JSON.stringify(t.state); run(t, 300, { move: [0, 1] }); for (let i = 0; i < 300; i++) t.back();
    expect(JSON.stringify(t.state)).toBe(at);
  });
});

describe('the assumption', () => {
  const room = hall({
    chalk: 2, signs: ['minus', 'double'],
    surfaces: [{ id: 'door', at: [0, 2, -20], normal: '+z', up: '+y', size: [3, 4] }, { id: 'in', at: [0, 2, 20], normal: '-z', up: '+y', size: [3, 4] }],
    bodies: [crate('bench', [3, 19.6, 0]), crate('big', [6, 0.4, 0])],
    kwastSigns: [{ kind: 'minus', a: on('bench') }, { kind: 'equals', a: { on: 'surface', id: 'door', u: 0, v: 0 }, b: { on: 'surface', id: 'in', u: 0, v: 0 }, fixed: true }],
    mechanisms: [{ type: 'proof', id: 'qed', sign: 1 }], solvedBy: 'qed',
  });
  it('is refused while the proof is not finished', () => {
    const t = new Timeline(compile(room)), ev = t.advance({ ...IDLE, commands: [{ t: 'erase', sign: 2 }] });
    expect(ev).toContainEqual({ t: 'refused', why: 'not-yours', id: 'door' }); expect(t.state.signs).toHaveLength(2);
  });
  it('ends every law when it is erased', () => {
    const w = compile({ ...room, kwastSigns: room.kwastSigns!.map(k => ({ ...k, fixed: false })) }), t = new Timeline(w);
    write(t, 'double', on('big')); t.state.player.scale = 2; t.state.player.pos = [0, 1.7, 0]; run(t, 30);
    expect(t.state.bodies.bench!.pos[1]).toBeCloseTo(19.6, 3);
    t.advance({ ...IDLE, commands: [{ t: 'erase', sign: 2 }] });
    expect(t.state.signs).toEqual([]); expect(t.state.player.scale).toBe(1); expect(t.state.player.pos[1]).toBeCloseTo(0.85, 3);
    expect(whyNot(w, t.state, 'double', on('big'))).toBe('no-chalk');
    run(t, 200); expect(t.state.bodies.bench!.pos[1]).toBeCloseTo(0.4, 2); expect(t.state.solvedAt).not.toBeNull();
  });
});

describe('what was done before', () => {
  const at: { min: V3; max: V3 } = { min: [-1, 0, -5], max: [1, 3, -4.8] };
  const w = compile(hall({ mechanisms: [{ type: 'done', id: 'd', level: 'r1' }, { type: 'door', id: 'x', ...at, needs: ['d'], swing: 'left' }] }));
  it('opens doors from the start', () => {
    expect(start(w).mechs.x!.active).toBe(false); expect(start(w, ['r1']).mechs.x).toEqual({ active: true, value: 1 });
    const t = new Timeline(w, start(w, ['r1'])); run(t, 5); expect(t.state.mechs.x!.value).toBe(1);
  });
});
