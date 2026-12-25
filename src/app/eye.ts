import * as THREE from 'three';
import { PLAYER, type V3, type WorldState } from '../contracts';
import type { Eye } from '../render/view';

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

export function lookQuat(yaw: number, pitch: number, grav: number): THREE.Quaternion {
  const cp = Math.cos(pitch), f = new THREE.Vector3(-Math.sin(yaw) * cp, Math.sin(pitch) * grav, -Math.cos(yaw) * cp), flat = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
  const right = flat.clone().cross(new THREE.Vector3(0, grav, 0)), up = right.clone().cross(f);
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, f.negate()));
}

/** The player's eyes: smooth over steps, rolling when gravity turns, with a small walking bob. */
export class Head {
  private lift = 0; private roll = new THREE.Quaternion(); private last: { grav: number; quat: THREE.Quaternion; y: number } | null = null; private stride = 0; private bob = 0;
  comfort = false;
  /** Counts footsteps; returns true when a foot comes down. */
  footstep = false;

  reset(): void { this.lift = 0; this.roll.identity(); this.last = null; }
  see(a: WorldState, b: WorldState, t: number, dt: number, fov: number): Eye {
    const p = a.player, q = b.player, far = Math.hypot(q.pos[0] - p.pos[0], q.pos[1] - p.pos[1], q.pos[2] - p.pos[2]) > 1.2, k = far ? 1 : t;
    const pos: V3 = [mix(p.pos[0], q.pos[0], k), mix(p.pos[1], q.pos[1], k), mix(p.pos[2], q.pos[2], k)], want = lookQuat(q.yaw, q.pitch, q.grav);
    if (this.last) {
      if (this.last.grav !== q.grav) this.roll.copy(this.last.quat).multiply(want.clone().invert());
      const jump = q.pos[1] - p.pos[1]; if (q.grounded && p.grounded && !far && Math.abs(jump) > 0.05 && a !== b && this.last.y !== q.pos[1]) this.lift -= jump;
    }
    this.lift *= Math.exp(-dt * 13); this.roll.slerp(new THREE.Quaternion(), 1 - Math.exp(-dt * (this.comfort ? 30 : 6.5)));
    const speed = Math.hypot(q.vel[0], q.vel[2]) / q.scale, walking = q.grounded && speed > 0.4;
    this.footstep = false;
    if (walking) { const was = this.stride; this.stride += speed * dt; if (Math.floor(this.stride / 0.78) !== Math.floor(was / 0.78)) this.footstep = true; }
    this.bob += ((walking ? 1 : 0) - this.bob) * (1 - Math.exp(-dt * 8));
    const up = (PLAYER.eye - PLAYER.height / 2) * q.scale + (this.comfort ? 0 : Math.sin((this.stride / 0.78) * Math.PI * 2) * 0.016 * this.bob * q.scale);
    pos[1] += up * q.grav + this.lift;
    const quat = this.roll.clone().multiply(want);
    this.last = { grav: q.grav, quat: quat.clone(), y: q.pos[1] };
    return { pos, quat, fov };
  }
}

/** Where the eye goes when a target tilts towards you like a page. */
export function pageEye(f: { at: V3; normal: V3; up: V3; right: V3; scale: number }, now: THREE.Quaternion, tall: number, fov: number): Eye {
  const n = new THREE.Vector3(...f.normal), y = new THREE.Vector3(0, 1, 0).applyQuaternion(now), flat = Math.abs(f.normal[1]) > 0.5;
  // On floors and ceilings the page keeps the side that is already up in view.
  const up = flat ? [new THREE.Vector3(...f.up), new THREE.Vector3(...f.right)].flatMap(v => [v, v.clone().negate()]).sort((a, b) => b.dot(y) - a.dot(y))[0]! : new THREE.Vector3(...f.up).multiplyScalar(y.y < 0 ? -1 : 1);
  const right = up.clone().cross(n), d = tall / 2 / Math.tan((fov * Math.PI) / 360);
  // A touch of the angle you came from remains, so that it feels like leaning in and not like a cut.
  return { pos: [f.at[0] + n.x * d, f.at[1] + n.y * d, f.at[2] + n.z * d], quat: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, n)).slerp(now, 0.06), fov };
}
