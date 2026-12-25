import * as THREE from 'three';
import type { V3 } from '../contracts';
import { dotMaterial } from './materials';

/** Falling grains: chalk dust under the finger, plaster when something heavy lands. Only for the eye. */
export class Dust {
  readonly points: THREE.Points;
  private pos: Float32Array; private dot: Float32Array; private vel: Float32Array; private age: Float32Array; private life: Float32Array; private next = 0;
  private geo = new THREE.BufferGeometry();
  constructor(color: 'red' | 'paper', private readonly n: number) {
    this.pos = new Float32Array(n * 3); this.dot = new Float32Array(n * 2); this.vel = new Float32Array(n * 3); this.age = new Float32Array(n).fill(9); this.life = new Float32Array(n).fill(1);
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); this.geo.setAttribute('dot', new THREE.BufferAttribute(this.dot, 2));
    this.points = new THREE.Points(this.geo, dotMaterial(color)); this.points.frustumCulled = false; this.points.layers.set(1); this.points.renderOrder = 5;
  }
  emit(at: V3, spread: number, speed: number, size: number, count: number, life = 0.9): void {
    for (let c = 0; c < count; c++) {
      const i = this.next = (this.next + 1) % this.n, a = Math.random() * 6.283, s = speed * Math.random();
      this.pos.set([at[0] + (Math.random() - 0.5) * spread, at[1] + (Math.random() - 0.5) * spread * 0.3, at[2] + (Math.random() - 0.5) * spread], i * 3);
      this.vel.set([Math.cos(a) * s, (Math.random() - 0.3) * s, Math.sin(a) * s], i * 3);
      this.dot[i * 2] = size * (0.4 + Math.random()); this.age[i] = 0; this.life[i] = life * (0.5 + Math.random());
    }
  }
  update(dt: number): void {
    let any = false;
    for (let i = 0; i < this.n; i++) {
      const a = this.age[i]! + dt, l = this.life[i]!; this.age[i] = a;
      if (a > l) { this.dot[i * 2 + 1] = 0; continue; }
      any = true;
      const j = i * 3;
      this.vel[j + 1]! -= 1.6 * dt;
      for (let k = 0; k < 3; k++) { this.vel[j + k]! *= 1 - 1.8 * dt; this.pos[j + k]! += this.vel[j + k]! * dt; }
      this.dot[i * 2 + 1] = 0.85 * (1 - a / l);
    }
    this.points.visible = any;
    if (any) { this.geo.attributes.position!.needsUpdate = true; this.geo.attributes.dot!.needsUpdate = true; }
  }
}

/** The dotted line of where things will be. */
export class FuturePath {
  readonly points: THREE.Points; private geo = new THREE.BufferGeometry(); private pos = new Float32Array(256 * 3); private dot = new Float32Array(256 * 2);
  constructor() {
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); this.geo.setAttribute('dot', new THREE.BufferAttribute(this.dot, 2));
    this.points = new THREE.Points(this.geo, dotMaterial('red')); this.points.frustumCulled = false; this.points.layers.set(1); this.points.renderOrder = 6; this.points.visible = false;
  }
  set(paths: number[][][]): void {
    let n = 0;
    for (const p of paths) {
      let last = p[0]!, walked = 0;
      p.forEach((q, i) => {
        walked += Math.hypot(q[0]! - last[0]!, q[1]! - last[1]!, q[2]! - last[2]!); last = q;
        if (n < 256 && i && walked > 0.16) { walked = 0; this.pos.set(q, n * 3); this.dot.set([0.034, 0.9 * (1 - (i / p.length) * 0.65)], n * 2); n++; }
      });
    }
    this.geo.setDrawRange(0, n); this.geo.attributes.position!.needsUpdate = true; this.geo.attributes.dot!.needsUpdate = true;
    this.points.visible = n > 0;
  }
}
