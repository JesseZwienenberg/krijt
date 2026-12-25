import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { TICK, type Dir, type V3 } from '../../src/contracts';
import { Head, lookQuat, pageEye } from '../../src/app/eye';
import { clone, compile, doorways, gate, mapDir, mapPoint, Timeline } from '../../src/sim';
import { hall, run, write } from '../sim/kit';

const paper = (id: string, at: V3, normal: Dir, up: Dir) => ({ id, at, normal, up, size: [5, 5] as [number, number] });
const ways: [string, ReturnType<typeof paper>, ReturnType<typeof paper>, [number, number]][] = [
  ['floor to wall', paper('a', [0, 0, -3], '+y', '-z'), paper('b', [20, 6, 0], '-x', '+y'), [0, 1]],
  ['wall to ceiling', paper('a', [0, 2.5, -20], '+z', '+y'), paper('b', [8, 20, 8], '-y', '-z'), [0, 1]],
  ['wall to wall', paper('a', [0, 2.5, -20], '+z', '+y'), paper('b', [-20, 2.5, 5], '+x', '+y'), [0, 1]],
];

describe('the eye in a doorway', () => {
  for (const [name, a, b, move] of ways) for (const size of [1, 2]) it(`${name}, ×${size}: the view does not jump, and turns upright`, () => {
    const normalWall = !name.startsWith('floor'), w = compile(hall({
      signs: ['equals', 'double'], surfaces: [a, b], spawn: { at: [0, 0, name.startsWith('floor') ? 0 : -16], yaw: 0 },
      solids: [{ look: 'floor', min: [-20, -1, -20], max: [20, 0, 20] }, { look: 'ceiling', min: [-20, 20, -20], max: [20, 21, 20] }, { look: 'wall', min: [-20, 0, -21], max: [20, 20, -20] }, { look: 'wall', min: [20, 0, -20], max: [21, 20, 20] }, { look: 'wall', min: [-21, 0, -20], max: [-20, 20, 20] }],
    })), t = new Timeline(w), head = new Head();
    if (size === 2) write(t, 'double', { on: 'surface', id: 'b', u: 0, v: 1 });
    write(t, 'equals', { on: 'surface', id: 'a', u: 0, v: normalWall ? -2 : 0 }); write(t, 'equals', { on: 'surface', id: 'b', u: 0, v: -2 });
    let eye = head.see(t.state, t.state, 1, TICK, 70), passed = false;
    for (let i = 0; i < 500; i++) {
      const prev = clone(t.state), ev = run(t, 1, { move: passed ? [0, 0] : move }), e = ev.find(e => e.t === 'passed' && e.who === 'player');
      if (e?.t !== 'passed') { eye = head.see(prev, t.state, 1, TICK, 70); continue; }
      const pair = doorways(w, t.state)[0]!, g = gate(pair[e.from]!, pair[e.from ? 0 : 1]!), before = eye;
      head.pass(g, prev, t.state); eye = head.see(prev, t.state, 1, TICK, 70); passed = true;
      const moved = Math.hypot(...mapPoint(g, before.pos).map((c, i) => c - eye.pos[i]!));
      expect(moved).toBeLessThan(0.75 * g.k * Math.max(0.2, Math.hypot(...prev.player.vel) / 20));
      const ahead = (q: THREE.Quaternion): V3 => new THREE.Vector3(0, 0, -1).applyQuaternion(q).toArray() as V3, up = (q: THREE.Quaternion): V3 => new THREE.Vector3(0, 1, 0).applyQuaternion(q).toArray() as V3;
      for (const f of [ahead, up]) mapDir(g, f(before.quat)).forEach((c, i) => expect(f(eye.quat)[i]!).toBeCloseTo(c, 3));
    }
    expect(passed).toBe(true);
    const p = t.state.player; expect(eye.quat.angleTo(lookQuat(p.yaw, p.pitch, p.grav))).toBeLessThan(0.05);
  });
});

it('stays in front of a wall while leaning over a page', () => {
  const f = { at: [0, 1, 0] as V3, normal: [0, 0, 1] as V3, up: [0, 1, 0] as V3, right: [1, 0, 0] as V3, scale: 1 }, q = new THREE.Quaternion();
  const free = pageEye(f, q, 1.4, 56), near = pageEye(f, q, 1.4, 56, 0.8);
  expect(free.pos[2]).toBeGreaterThan(1); expect(near.pos[2]).toBeCloseTo(0.65); expect(near.fov).toBeGreaterThan(80);
});
