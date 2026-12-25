import * as THREE from 'three';
import type { LevelData, V3, WorldState } from '../contracts';
import { inkMaterial } from './materials';
import { catPicture, catSteps, texture } from './pictures';

const SIZE = 0.62, STRIDE = 0.17, NEAR = 3.4;

/**
 * Lemma. She sits where the level puts her and walks when somebody moves her. In the shy corridor she keeps her distance,
 * backwards, with her eyes on you: that is how it is done.
 */
export class Lemma {
  readonly mesh: THREE.Mesh; private maps: Record<'open' | 'shut' | 'steps', THREE.Texture>; private at: V3; private asked: V3 | null = null; private gone = 0; private rest = 9; private way: V3 = [0, 0, -1]; private readonly shy: boolean; private jumped = -1; private view = -1;
  constructor(private readonly l: LevelData, private readonly home: NonNullable<LevelData['cat']>) {
    this.maps = { open: texture(catPicture()), shut: texture(catPicture(true)), steps: texture(catSteps()) }; this.at = [...home.at];
    const g = new THREE.PlaneGeometry(SIZE, SIZE); g.setAttribute('kind', new THREE.Float32BufferAttribute([0, 0, 0, 0], 1)); g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(12).fill(1), 3));
    this.mesh = new THREE.Mesh(g, inkMaterial({ map: this.maps.open, calm: 0.6, cut: true, side: THREE.DoubleSide })); this.mesh.name = 'lemma';
    this.shy = l.mechanisms.some(m => m.type === 'shy');
    this.sit(0);
  }
  /** Puts her somewhere for this frame. Null sends her home. */
  walk(p: V3 | null): void { this.asked = p; if (!p) { this.at = [...this.home.at]; this.rest = 9; } }

  sync(a: WorldState, b: WorldState, t: number, dt: number, time: number, eye: THREE.Vector3): void {
    let to = this.asked;
    if (this.shy) {
      const z0 = a.player.pos[2], z1 = b.player.pos[2], jump = Math.abs(z1 - z0) > 1.5 ? z1 - z0 : 0, z = jump ? z1 : z0 + (z1 - z0) * t;
      // The corridor repeats itself unseen, and she goes along with it.
      if (jump && a !== b && this.jumped !== b.tick) { this.at[2] += jump; this.jumped = b.tick; }
      const end = Object.values(b.bodies)[0]?.pos[2] ?? this.l.bounds.min[2], goal = Math.max(end + 0.9, Math.min(this.home.at[2], z - NEAR));
      const gap = goal - this.at[2]; to = [this.home.at[0], this.home.at[1], Math.abs(gap) > 14 ? goal : this.at[2] + Math.min(0, Math.max(-dt * 6, gap))];
      if (z - this.at[2] > 13) to[2] = Math.min(this.home.at[2], goal);
    }
    if (!to) { this.sit(time); return; }
    const d: V3 = [to[0] - this.at[0], to[1] - this.at[1], to[2] - this.at[2]], far = Math.hypot(d[0], d[2]); this.at = [...to];
    if (far > 1e-4 && far < 1) { this.gone += far; this.rest = 0; this.way = [d[0] / far, 0, d[2] / far]; } else this.rest += dt;
    if (this.rest > 0.25) { this.sit(time, eye); return; }
    // Seen from the side, from behind or from the front, whichever is nearest; she always turns her picture to you.
    const face = this.shy ? -1 : 1, vx = eye.x - to[0], vz = eye.z - to[2], l = Math.hypot(vx, vz) || 1, front = (this.way[0] * vx + this.way[2] * vz) * face / l, side = (this.way[0] * vz - this.way[2] * vx) * face, row = front > 0.72 ? 2 : front < -0.72 ? 1 : 0;
    this.show('steps', (Math.floor(this.gone / STRIDE) * face & 3) + row * 4, row === 0 && side < 0); this.put(to, Math.atan2(vx, vz), 1);
  }
  private sit(time: number, eye?: THREE.Vector3): void {
    this.show(time % 5.3 < 0.14 ? 'shut' : 'open', -1, false);
    const up = this.home.ceiling && !this.asked ? -1 : 1; this.put(this.at, eye ? Math.atan2(eye.x - this.at[0], eye.z - this.at[2]) : this.home.ry, up);
  }
  private put(p: V3, ry: number, up: number): void { const m = this.mesh; m.position.set(p[0], p[1] + SIZE * 0.49 * up, p[2]); m.rotation.set(0, ry, up < 0 ? Math.PI : 0); }
  private show(k: keyof Lemma['maps'], cell: number, flip: boolean): void {
    (this.mesh.material as THREE.ShaderMaterial).uniforms.map!.value = this.maps[k]; const v = cell * 2 + (flip ? 1 : 0); if (v === this.view) return; this.view = v;
    const x = cell < 0 ? 0 : (cell % 4) / 4, y = cell < 0 ? 0 : 1 - (Math.floor(cell / 4) + 1) / 3, w = cell < 0 ? 1 : 0.25, h = cell < 0 ? 1 : 1 / 3, [l, r] = flip ? [x + w, x] : [x, x + w], uv = this.mesh.geometry.attributes.uv!;
    ([[l, y + h], [r, y + h], [l, y], [r, y]] as const).forEach(([a, b], i) => uv.setXY(i, a, b)); uv.needsUpdate = true;
  }
  dispose(): void { for (const t of Object.values(this.maps)) t.dispose(); }
}
