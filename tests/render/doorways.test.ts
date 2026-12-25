import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { Dir, SignState, Surface, V3, WorldState } from '../../src/contracts';
import { LEVELS } from '../../src/content';
import { clipTo, covers, eyeThrough, frameOf, FULL, inFrame, openings, passage, through, type Doorway } from '../../src/render/doorways';
import { compile, gate, mapPoint, start, type World } from '../../src/sim';

const DIRS: Dir[] = ['+x', '-x', '+y', '-y', '+z', '-z'];
const surface = (id: string, at: V3, normal: Dir): Surface => ({ id, at, normal, up: normal[1] === 'y' ? '-z' : '+y', size: [3, 4.6] });
function room(a: Dir, b: Dir, double: boolean): { w: World; s: WorldState; ways: Doorway[] } {
  const w = compile({ ...LEVELS[0]!, surfaces: [surface('a', [-3, 2.3, 1], a), surface('b', [4, 2.3, -2], b)] }), s = start(w), on = (id: string): SignState['a'] => ({ on: 'surface', id, u: 0.2, v: 0 });
  s.signs = [{ id: 1, kind: 'equals', a: on('a'), b: on('b'), ink: [0, 0], by: 'player' }];
  if (double) s.signs.push({ id: 2, kind: 'double', a: on('b'), b: null, ink: [0, 0], by: 'player' });
  return { w, s, ways: openings(w, s) };
}
const front = (d: Doorway, x: number, y: number, z: number): V3 => new THREE.Vector3(x, y, z).applyMatrix4(frameOf(d.a)).toArray() as V3;

describe('the view through a doorway', () => {
  it('uses the same transform as the simulation, for every orientation and size', () => {
    for (const a of DIRS) for (const b of DIRS) for (const double of [false, true]) for (const d of room(a, b, double).ways) {
      const p: V3 = [0.7, 1.9, -0.4], q = mapPoint(gate(d.a, d.b), p), v = new THREE.Vector3(...p).applyMatrix4(through(d.a, d.b));
      v.toArray().forEach((n, i) => expect(n).toBeCloseTo(q[i]!, 9));
    }
  });
  it('there and back again is where you were', () => {
    for (const a of DIRS) for (const b of DIRS) { const [d, e] = room(a, b, true).ways as [Doorway, Doorway]; through(d.a, d.b).premultiply(through(e.a, e.b)).elements.forEach((n, i) => expect(n).toBeCloseTo(i % 5 ? 0 : 1, 9)); }
  });
  it('moves the eye once it is behind the paper, and only inside the opening', () => {
    for (const a of DIRS) { const { ways } = room(a, '+z', false), d = ways[0]!, body = front(d, 0, 0, 0.1);
      expect(eyeThrough(ways, body, front(d, 0, 0.2, 0.01), 1)).toBeNull();
      expect(eyeThrough(ways, body, front(d, 0, 0.2, -0.01), 1)).not.toBeNull();
      expect(eyeThrough(ways, body, front(d, 1.2, 0.2, -0.01), 1)).toBeNull();
      const eye = new THREE.Vector3(...front(d, 0, 0.2, -0.01)).applyMatrix4(eyeThrough(ways, body, front(d, 0, 0.2, -0.01), 1)!).toArray() as V3;
      expect(inFrame(d.b, eye)[2]).toBeCloseTo(0.01, 9); }
  });
  it('recognises a passage by its jump, and leaves ordinary movement alone', () => {
    const { ways } = room('+x', '-y', true), d = ways[0]!, p = front(d, 0.1, 0, 0.05), q = new THREE.Vector3(...front(d, 0.1, 0, -0.05)).applyMatrix4(through(d.a, d.b)).toArray() as V3;
    expect(passage(ways, p, q)).not.toBeNull();
    expect(passage(ways, p, front(d, 0.1, 0, 0.5))).toBeNull();
  });
});

describe('what is drawn', () => {
  const cam = new THREE.PerspectiveCamera(60, 2, 0.03, 90); cam.position.set(0, 1.6, 3); cam.updateMatrixWorld();
  const vp = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), eye: V3 = [0, 1.6, 3];
  const mouth = (at: V3, normal: Dir): Doorway['a'] => { const { w, s } = room('+z', '+x', false); w.surface.a = surface('a', at, normal); return openings(w, s)[0]!.a; };
  it('skips mouths from behind and outside the picture', () => {
    expect(covers(mouth([0, 2.3, -3], '+z'), eye, vp, FULL)).not.toBeNull();
    expect(covers(mouth([0, 2.3, -3], '-z'), eye, vp, FULL)).toBeNull();
    expect(covers(mouth([0, 2.3, 9], '-z'), eye, vp, FULL)).toBeNull();
    expect(covers(mouth([0, 2.3, -3], '+z'), eye, vp, [0.8, 0.8, 1, 1])).toBeNull();
    // Partly behind the eye: a floor you stand on, while you look down a little.
    const down = cam.clone(); down.rotation.x = -0.9; down.updateMatrixWorld(); const v = new THREE.Matrix4().multiplyMatrices(down.projectionMatrix, down.matrixWorldInverse);
    const r = covers(mouth([0, 0, 3], '+y'), eye, v, FULL); expect(r).not.toBeNull(); expect(r![1]).toBe(-1); expect(r![3]).toBeLessThan(1);
  });
  it('cuts everything in front of the exit', () => {
    const m = mouth([0, 2.3, 0], '-z'), P = cam.projectionMatrix.clone(); clipTo(P, cam.matrixWorldInverse, m);
    const z = (p: V3): number => { const v = new THREE.Vector4(...p, 1).applyMatrix4(cam.matrixWorldInverse).applyMatrix4(P); return v.z / v.w; };
    expect(z([0.3, 1, 0.2])).toBeLessThan(-1); expect(z([0.3, 1, -0.2])).toBeGreaterThan(-1); expect(z([2, 1, -6])).toBeLessThan(1);
  });
});
