import * as THREE from 'three';
import { WORLD, type Paint } from './palette';
import { lineMaterial } from './materials';
import { seeded, type Rnd } from './noise';

export const T = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1): THREE.Matrix4 =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(s, s, s));
export const KIND = { picture: 0, floor: 1, wood: 2, tiled: 3, plain: 4, chalk: 5, plaster: 6, light: 7, tiles: 8, planks: 9 } as const;
type Kind = (typeof KIND)[keyof typeof KIND];

const STRIP = (() => {
  const d: number[] = [], ix: number[] = [];
  let v = 0;
  for (const [lay, n] of [[0, 5], [1, 4]] as const) for (let k = 0; k < n; k++) {
    for (const sg of [-1, 1]) d.push(k / (n - 1), sg, lay);
    if (k) ix.push(v - 2, v - 1, v, v - 1, v + 1, v);
    v += 2;
  }
  return { d: new THREE.Float32BufferAttribute(d, 3), ix };
})();

/** Collects parts into one mesh and one set of pen lines. */
export class Drawing {
  private p: number[] = []; private n: number[] = []; private c: number[] = []; private k: number[] = [];
  private e: number[] = []; private w: number[] = [];
  private stack = [new THREE.Matrix4()];
  /** How far from the middle the paper on each side lies, so that chalk goes in front of it. */
  readonly sheets = new Map<string, number>();
  /** Pen weight for the next parts. */
  weight = 1;
  constructor(readonly rnd: Rnd = seeded(11)) {}

  private get m(): THREE.Matrix4 { return this.stack[this.stack.length - 1]!; }
  at(m: THREE.Matrix4, f: (d: this) => void): this { this.stack.push(this.m.clone().multiply(m)); f(this); this.stack.pop(); return this; }

  geo(g: THREE.BufferGeometry, m: THREE.Matrix4, paint: Paint, kind: Kind = KIND.plain, angle = 32): this {
    const M = this.m.clone().multiply(m), q = g.index ? g.toNonIndexed() : g.clone(), c = new THREE.Color(WORLD[paint]);
    q.applyMatrix4(M);
    const pos = q.attributes.position!.array, nor = q.attributes.normal!.array;
    for (let i = 0; i < pos.length; i += 3) { this.p.push(pos[i]!, pos[i + 1]!, pos[i + 2]!); this.n.push(nor[i]!, nor[i + 1]!, nor[i + 2]!); this.c.push(c.r, c.g, c.b); this.k.push(kind); }
    if (angle) { const E = new THREE.EdgesGeometry(g, angle); E.applyMatrix4(M); const a = E.attributes.position!.array; for (let i = 0; i < a.length; i += 6) this.edge(a[i]!, a[i + 1]!, a[i + 2]!, a[i + 3]!, a[i + 4]!, a[i + 5]!); }
    return this;
  }
  box(w: number, h: number, d: number, x: number, y: number, z: number, paint: Paint, kind: Kind = KIND.plain, rx = 0, ry = 0, rz = 0, lines = true): this {
    return this.geo(new THREE.BoxGeometry(w, h, d), T(x, y, z, rx, ry, rz), paint, kind, lines ? 32 : 0);
  }
  cyl(r1: number, r2: number, h: number, x: number, y: number, z: number, paint: Paint, kind: Kind = KIND.plain, rx = 0, rz = 0, seg = 12): this {
    return this.geo(new THREE.CylinderGeometry(r1, r2, h, seg), T(x, y, z, rx, 0, rz), paint, kind, 40);
  }
  quad(v: number[], normal: [number, number, number], paint: Paint, kind: Kind): this {
    const c = new THREE.Color(WORLD[paint]);
    for (const i of [0, 1, 2, 0, 2, 3]) { this.p.push(v[i * 3]!, v[i * 3 + 1]!, v[i * 3 + 2]!); this.n.push(...normal); this.c.push(c.r, c.g, c.b); this.k.push(kind); }
    return this;
  }
  /** World-space edge, not affected by `at`. */
  edge(...a: [number, number, number, number, number, number]): this { this.e.push(...a); this.w.push(this.weight); return this; }
  line(...a: number[]): this {
    const v: THREE.Vector3[] = [];
    for (let i = 0; i < a.length; i += 3) v.push(new THREE.Vector3(a[i], a[i + 1], a[i + 2]).applyMatrix4(this.m));
    for (let i = 1; i < v.length; i++) this.edge(v[i - 1]!.x, v[i - 1]!.y, v[i - 1]!.z, v[i]!.x, v[i]!.y, v[i]!.z);
    return this;
  }

  /** Everything from another drawing, moved. */
  take(o: Drawing, m: THREE.Matrix4): this {
    const M = this.m.clone().multiply(m), R = new THREE.Matrix3().getNormalMatrix(M), v = new THREE.Vector3();
    for (let i = 0; i < o.p.length; i += 3) { v.fromArray(o.p, i).applyMatrix4(M); this.p.push(v.x, v.y, v.z); v.fromArray(o.n, i).applyMatrix3(R).normalize(); this.n.push(v.x, v.y, v.z); }
    this.c.push(...o.c); this.k.push(...o.k);
    for (let i = 0; i < o.e.length; i += 3) { v.fromArray(o.e, i).applyMatrix4(M); this.e.push(v.x, v.y, v.z); }
    this.w.push(...o.w);
    return this;
  }
  bounds(): { min: number[]; max: number[] } { const b = new THREE.Box3().setFromArray(this.p); return { min: b.min.toArray(), max: b.max.toArray() }; }
  get triangles(): number { return this.p.length / 9; }
  /** Each pen line is two ribbons, 14 triangles together. */
  get lines(): number { return this.w.length; }

  mesh(mat: THREE.Material, pen: THREE.Material = lineMaterial()): THREE.Group {
    const g = new THREE.Group();
    if (this.p.length) {
      const b = new THREE.BufferGeometry(), set = (n: string, a: number[], s: number) => b.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
      set('position', this.p, 3); set('normal', this.n, 3); set('color', this.c, 3); set('kind', this.k, 1); set('uv', new Array<number>((this.p.length / 3) * 2).fill(0), 2);
      const m = new THREE.Mesh(b, mat); m.name = 'body';
      g.add(m);
    }
    if (this.e.length) {
      const b = new THREE.InstancedBufferGeometry(), n = this.e.length / 6, buf = new THREE.InstancedInterleavedBuffer(new Float32Array(this.e), 6), sw = new Float32Array(n * 2);
      for (let i = 0; i < n; i++) { sw[i * 2] = this.rnd(100); sw[i * 2 + 1] = this.w[i]!; }
      b.setIndex(STRIP.ix); b.setAttribute('d', STRIP.d); b.setAttribute('position', STRIP.d);
      b.setAttribute('pa', new THREE.InterleavedBufferAttribute(buf, 3, 0)); b.setAttribute('pb', new THREE.InterleavedBufferAttribute(buf, 3, 3));
      b.setAttribute('sw', new THREE.InstancedBufferAttribute(sw, 2)); b.instanceCount = n;
      const m = new THREE.Mesh(b, pen); m.name = 'lines'; m.layers.set(1); m.frustumCulled = false; m.renderOrder = 2;
      g.add(m);
    }
    return g;
  }
}
