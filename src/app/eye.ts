import * as THREE from 'three';
import { PLAYER, TICK, type V3, type WorldState } from '../contracts';
import type { Eye } from '../render/view';
import { mapDir, mapPoint, type Gate } from '../sim';

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

export function lookQuat(yaw: number, pitch: number, grav: number): THREE.Quaternion {
  const cp = Math.cos(pitch), f = new THREE.Vector3(-Math.sin(yaw) * cp, Math.sin(pitch) * grav, -Math.cos(yaw) * cp), flat = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
  const right = flat.clone().cross(new THREE.Vector3(0, grav, 0)), up = right.clone().cross(f);
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, f.negate()));
}

/** The turn that a doorway gives to a view. */
function turnOf(g: Gate): THREE.Quaternion {
  const [x, y, z] = ([[1, 0, 0], [0, 1, 0], [0, 0, 1]] as V3[]).map(d => new THREE.Vector3(...mapDir(g, d)));
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x!, y!, z!));
}

/**
 * The player's eyes: smooth over steps, with a small walking bob. When a doorway or gravity turns the player,
 * the simulation is upright at once; the eyes start where they were and swing upright around the middle of the body.
 */
export class Head {
  private lift = 0; private slip = new THREE.Vector3(); private roll = new THREE.Quaternion(); private top = new THREE.Vector3(0, 1, 0); private last: { grav: number; quat: THREE.Quaternion; y: number } | null = null; private stride = 0; private bob = 0;
  private through: { g: Gate; tick: number } | null = null;
  comfort = false;
  /** Counts footsteps; returns true when a foot comes down. */
  footstep = false;

  reset(grav = 1): void { this.top.set(0, grav, 0); this.lift = 0; this.slip.set(0, 0, 0); this.roll.identity(); this.last = null; this.through = null; }
  /** The player went through a doorway in the tick from `a` to `b`. */
  pass(g: Gate, a: WorldState, b: WorldState): void {
    const p = a.player, from = mapPoint(g, p.pos.map((c, i) => c + p.vel[i]! * TICK) as V3), turn = turnOf(g);
    this.slip.applyQuaternion(turn).multiplyScalar(g.k).add(new THREE.Vector3(...from).sub(new THREE.Vector3(...b.player.pos)));
    if (this.slip.length() > 2.5 * b.player.scale) this.slip.setLength(2.5 * b.player.scale);
    if (this.last) this.last = { grav: b.player.grav, quat: turn.clone().multiply(this.last.quat), y: b.player.pos[1] };
    this.roll.copy(this.last?.quat ?? this.roll).multiply(lookQuat(b.player.yaw, b.player.pitch, b.player.grav).invert());
    this.top.applyQuaternion(turn); this.lift = 0; this.through = { g, tick: b.tick };
  }
  see(a: WorldState, b: WorldState, t: number, dt: number, fov: number): Eye {
    const p = a.player, q = b.player, passing = this.through?.tick === b.tick && a.tick < b.tick, from = passing ? mapPoint(this.through!.g, p.pos) : p.pos;
    const leap = !passing && Math.hypot(...q.pos.map((c, i) => c - from[i]!)) > 1.2, k = leap ? 1 : t, want = lookQuat(q.yaw, q.pitch, q.grav);
    if (leap) { this.top.set(0, q.grav, 0); this.slip.set(0, 0, 0); this.roll.identity(); this.lift = 0; }
    else if (this.last) {
      if (this.last.grav !== q.grav) this.roll.copy(this.last.quat).multiply(want.clone().invert());
      const jump = q.pos[1] - p.pos[1]; if (!passing && q.grounded && p.grounded && Math.abs(jump) > 0.05 && a !== b && this.last.y !== q.pos[1]) this.lift -= jump;
    }
    this.lift *= Math.exp(-dt * 13);
    if (!passing) { const k = 1 - Math.exp(-dt * (this.comfort ? 30 : 6.5)); this.roll.slerp(new THREE.Quaternion(), k); this.top.applyQuaternion(new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(this.top, new THREE.Vector3(0, q.grav, 0)), k)).normalize(); this.slip.multiplyScalar(Math.exp(-dt * (this.comfort ? 30 : 9))); }
    const speed = Math.hypot(q.vel[0], q.vel[2]) / q.scale, walking = q.grounded && speed > 0.4;
    this.footstep = false;
    if (walking) { const was = this.stride; this.stride += speed * dt; if (Math.floor(this.stride / 0.78) !== Math.floor(was / 0.78)) this.footstep = true; }
    this.bob += ((walking ? 1 : 0) - this.bob) * (1 - Math.exp(-dt * 8));
    const up = (PLAYER.eye - PLAYER.height / 2) * q.scale + (this.comfort ? 0 : Math.sin((this.stride / 0.78) * Math.PI * 2) * 0.016 * this.bob * q.scale);
    const top = this.top.clone().multiplyScalar(up).add(this.slip), pos = from.map((c, i) => mix(c, q.pos[i]!, k) + top.getComponent(i)) as V3;
    pos[1] += this.lift;
    const quat = this.roll.clone().multiply(want);
    this.last = { grav: q.grav, quat: quat.clone(), y: q.pos[1] };
    return { pos, quat, fov };
  }
}

/** Where the eye goes when a target tilts towards you like a page. */
export function pageEye(f: { at: V3; normal: V3; up: V3; right: V3; scale: number }, now: THREE.Quaternion, tall: number, fov: number, room = Infinity): Eye {
  const n = new THREE.Vector3(...f.normal), y = new THREE.Vector3(0, 1, 0).applyQuaternion(now), flat = Math.abs(f.normal[1]) > 0.5;
  // On floors and ceilings the page keeps the side that is already up in view.
  const up = flat ? [new THREE.Vector3(...f.up), new THREE.Vector3(...f.right)].flatMap(v => [v, v.clone().negate()]).sort((a, b) => b.dot(y) - a.dot(y))[0]! : new THREE.Vector3(...f.up).multiplyScalar(y.y < 0 ? -1 : 1);
  const right = up.clone().cross(n), far = tall / 2 / Math.tan((fov * Math.PI) / 360), d = Math.max(0.3, Math.min(far, room - 0.15));
  // A wall behind you: stay in front of it, and look wider.
  if (d < far) fov = Math.min(105, (2 * Math.atan(tall / 2 / d) * 180) / Math.PI);
  // A touch of the angle you came from remains, so that it feels like leaning in and not like a cut.
  return { pos: [f.at[0] + n.x * d, f.at[1] + n.y * d, f.at[2] + n.z * d], quat: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, n)).slerp(now, 0.06), fov };
}
