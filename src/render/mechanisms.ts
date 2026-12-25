import * as THREE from 'three';
import type { LevelData, Mechanism, V3, WorldState } from '../contracts';
import { beamReach, cross, DIRS } from '../sim';
import { PAN_CHAIN } from './bodies';
import { Drawing, KIND, T } from './draw';
import { seeded } from './noise';

const { wood: WD, plain: PL } = KIND, PI = Math.PI;
type Of<K extends Mechanism['type']> = Extract<Mechanism, { type: K }>;
/** What a mechanism needs to know each frame. `at` is where a body is drawn right now. */
export interface MechFrame { a: WorldState; b: WorldState; t: number; dt: number; backwards: boolean; at(id: string): THREE.Vector3 }
export interface MechView { group: THREE.Group; update(f: MechFrame): boolean }

export const faceMatrix = (at: V3, n: V3, up: V3, off = 0): THREE.Matrix4 => { const r = cross(up, n); return new THREE.Matrix4().set(r[0], up[0], n[0], at[0] + n[0] * off, r[1], up[1], n[1], at[1] + n[1] * off, r[2], up[2], n[2], at[2] + n[2] * off, 0, 0, 0, 1); };
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const value = (f: MechFrame, id: string): number => mix(f.a.mechs[id]!.value, f.b.mechs[id]!.value, f.t);

function button(q: Of<'button'>, m: THREE.Material): MechView {
  const n = DIRS[q.normal], up: V3 = q.normal[1] === 'y' ? [0, 0, -1] : [0, 1, 0], [w, h] = q.size, group = new THREE.Group(), base = new Drawing(), pad = new Drawing();
  // On a floor things slide onto it, so there it is low and has a slope around it. Anywhere else it sticks out, to be seen.
  const flat = q.normal === '+y', top = flat ? 0.075 : 0.205, thick = flat ? 0.05 : 0.16, sink = flat ? 0.022 : 0.185;
  base.weight = 1.5;
  if (flat) { const g = new THREE.CylinderGeometry(Math.SQRT1_2, Math.SQRT1_2 * 1.28, 1, 4).toNonIndexed(); g.rotateY(PI / 4); g.rotateX(PI / 2); g.computeVertexNormals(); base.geo(g, new THREE.Matrix4().makeScale(w + 0.05, h + 0.05, 0.045).setPosition(0, 0, 0.0225), 'dark', WD); }
  else base.box(w + 0.16, h + 0.16, 0.03, 0, 0, 0.012, 'dark', WD);
  pad.weight = 1.7; pad.box(w, h, thick, 0, 0, top - 0.025 - thick / 2, 'brass').box(w * 0.6, h * 0.6, 0.03, 0, 0, top - 0.015, 'lamp');
  // The weight it asks for is drawn on it, one small square per crate.
  const k = Math.round(q.mass); if (k > 1 && k <= 9) for (let i = 0; i < k; i++) { const c = Math.ceil(Math.sqrt(k)), s = Math.min(w, h) * 0.13, x = ((i % c) - (c - 1) / 2) * s * 1.7, y = (Math.floor(i / c) - (Math.ceil(k / c) - 1) / 2) * s * 1.7; pad.line(x - s / 2, y - s / 2, top + 0.002, x + s / 2, y - s / 2, top + 0.002, x + s / 2, y + s / 2, top + 0.002, x - s / 2, y + s / 2, top + 0.002, x - s / 2, y - s / 2, top + 0.002); }
  const p = pad.mesh(m); group.add(base.mesh(m), p); group.applyMatrix4(faceMatrix(q.at, n, up));
  return { group, update(f) { const z = -sink * value(f, q.id), moved = Math.abs(p.position.z - z) > 1e-4; p.position.z = z; return moved; } };
}

function door(q: Of<'door'>, m: THREE.Material): MechView {
  const alongX = q.max[0] - q.min[0] > q.max[2] - q.min[2], w = alongX ? q.max[0] - q.min[0] : q.max[2] - q.min[2], h = q.max[1] - q.min[1], left = q.swing === 'left', d = new Drawing(), s = left ? 1 : -1;
  d.weight = 1.3;
  d.box(w - 0.04, h - 0.02, 0.06, (s * w) / 2, h / 2, 0, 'green', WD);
  for (const [y, hh] of [[0.255, 0.325], [0.675, 0.37]] as const) d.box(w - 0.4, hh * h, 0.02, (s * w) / 2, y * h, 0.032, 'leaf', WD).box(w - 0.4, hh * h, 0.02, (s * w) / 2, y * h, -0.032, 'leaf', WD);
  for (const z of [-0.07, 0.07]) d.geo(new THREE.SphereGeometry(0.045, 10, 8), T(s * (w - 0.12), Math.min(1, h * 0.47), z), 'brass', PL, 0);
  const g = d.mesh(m), group = new THREE.Group();
  group.position.set(alongX ? (left ? q.min[0] : q.max[0]) : (q.min[0] + q.max[0]) / 2, q.min[1], alongX ? (q.min[2] + q.max[2]) / 2 : left ? q.max[2] : q.min[2]);
  g.rotation.y = alongX ? 0 : PI / 2; group.add(g);
  return { group, update(f) { const v = value(f, q.id), r = (left ? 1 : -1) * v * v * (3 - 2 * v) * 1.75, moved = Math.abs(group.rotation.y - r) > 1e-4; group.rotation.y = r; return moved; } };
}

/** Planks nailed over an opening. When they break they fly apart, and going back in time puts them together again. */
function barricade(q: Of<'barricade'>, m: THREE.Material, floor: number): MechView {
  const size = q.max.map((c, i) => c - q.min[i]!) as V3, alongX = size[0] >= size[2], w = alongX ? size[0] : size[2], h = size[1], l = alongX ? size[2] : size[0], r = seeded(w * 91 + h * 17), group = new THREE.Group(), inner = new THREE.Group();
  group.position.set((q.min[0] + q.max[0]) / 2, q.min[1], (q.min[2] + q.max[2]) / 2); if (!alongX) group.rotation.y = PI / 2; group.add(inner);
  const n = Math.max(3, Math.min(6, Math.round(h / 0.42))), parts: { o: THREE.Group; at: V3; rz: number; v: V3; spin: V3 }[] = [];
  const plank = (len: number, x: number, y: number, z: number, rz: number, c: 'wood' | 'wood2'): void => {
    const d = new Drawing(seeded(y * 40 + x * 9 + 5)); d.weight = 1.5; d.box(len, Math.min(0.26, (h / n) * 0.8), Math.min(0.07, l * 0.45), 0, 0, 0, c, WD);
    for (const s of [-1, 1]) d.geo(new THREE.SphereGeometry(0.018, 6, 5), T(s * (len / 2 - 0.12), 0.03, Math.min(0.04, l * 0.24)), 'iron', PL, 0);
    const o = d.mesh(m); o.position.set(x, y, z); o.rotation.z = rz; inner.add(o); parts.push({ o, at: [x, y, z], rz, v: [r(-1.6, 1.6), r(0.6, 3.4), r(2.5, 7)], spin: [r(-7, 7), r(-4, 4), r(-7, 7)] });
  };
  for (let i = 0; i < n; i++) plank(w * r(0.96, 1.04), 0, ((i + 0.5) * h) / n, l * 0.2, r(-0.05, 0.05), i % 2 ? 'wood2' : 'wood');
  plank(Math.hypot(w, h) * 0.86, 0, h / 2, -l * 0.2, Math.atan2(h, w), 'wood2');
  let age = -1, way = 1;
  return { group, update(f) {
    const on = f.b.mechs[q.id]!.active, was = age;
    if (on && age < 0) {
      // Away from whatever hit it. A room that was saved like this starts with the planks on the floor.
      age = f.a.mechs[q.id]!.active ? 9 : 0;
      const c = new THREE.Vector3(...[0, 1, 2].map(i => (q.min[i]! + q.max[i]!) / 2) as V3), near = Object.keys(f.b.bodies).map(id => ({ p: f.b.bodies[id]!.vel, d: c.distanceTo(f.at(id)) })).sort((x, y) => x.d - y.d)[0];
      if (near) way = Math.sign(near.p[alongX ? 2 : 0]) || 1;
    }
    age = on ? Math.min(9, age + (f.b.frozen ? 0 : f.dt)) : age < 0 ? -1 : age - f.dt * 5; if (!on && age < 0) age = -1;
    if (age === was) return false;
    const t = Math.max(0, age);
    for (const p of parts) {
      // Flight until it meets the floor, and then it lies still.
      const y0 = q.min[1] + p.at[1] - floor - 0.05, land = (p.v[1] + Math.sqrt(p.v[1] ** 2 + 20 * Math.max(0, y0))) / 10, k = Math.min(t, land), flat = Math.min(1, t / land) ** 3;
      p.o.position.set(p.at[0] + p.v[0] * k, p.at[1] + p.v[1] * k - 5 * k * k, p.at[2] + p.v[2] * way * k);
      p.o.rotation.set(mix(p.spin[0] * k, PI / 2, flat), p.spin[1] * k, mix(p.rz + p.spin[2] * k, p.spin[2], flat));
    }
    return true;
  } };
}

/** A beam at the ceiling with two wheels, and a rope down to each pan. */
function pulley(q: Of<'pulley'>, m: THREE.Material, l: LevelData): MechView {
  const group = new THREE.Group(), defs = [q.a, q.b].map(id => l.bodies.find(b => b.id === id)!), R = 0.26, top = l.bounds.max[1] - 0.42, tie = defs.map(d => d.size[1] / 2 + (d.look === 'pan' ? PAN_CHAIN + 0.08 : 0));
  const [a, b] = defs.map(d => d.at) as [V3, V3], dx = b[0] - a[0], dz = b[2] - a[2], len = Math.hypot(dx, dz), turn = Math.atan2(-dz, dx), d = new Drawing();
  d.at(T((a[0] + b[0]) / 2, 0, (a[2] + b[2]) / 2, 0, turn), k => {
    k.box(len + 1, 0.16, 0.16, 0, l.bounds.max[1] - 0.08, 0, 'dark', WD);
    for (const s of [-1, 1]) for (const z of [-0.07, 0.07]) k.box(0.05, 0.36, 0.02, s * (len / 2 - R), top + 0.17, z, 'iron');
    k.line(-len / 2 + R, top + R, 0, len / 2 - R, top + R, 0);
  });
  group.add(d.mesh(m));
  const wheels = [-1, 1].map(s => {
    const w = new Drawing(); w.weight = 1.3; w.geo(new THREE.CylinderGeometry(R, R, 0.07, 20), T(0, 0, 0, PI / 2), 'wood', WD, 50).geo(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 10), T(0, 0, 0, PI / 2), 'brass', PL, 40);
    for (let i = 0; i < 3; i++) { const c = Math.cos((i * PI) / 3) * R * 0.8, e = Math.sin((i * PI) / 3) * R * 0.8; for (const z of [-0.037, 0.037]) w.line(-c, -e, z, c, e, z); }
    const g = w.mesh(m), h = new THREE.Group(); h.position.set((a[0] + b[0]) / 2 + (Math.cos(turn) * s * (len / 2 - R)), top, (a[2] + b[2]) / 2 - Math.sin(turn) * s * (len / 2 - R)); h.rotation.y = turn; h.add(g); group.add(h); return g;
  });
  const ropes = defs.map(k => { const w = new Drawing(); w.weight = 1.2; w.geo(new THREE.CylinderGeometry(0.02, 0.02, 1, 6), T(0, 0.5, 0), 'oat', PL, 0).line(-0.02, 0, 0, -0.02, 1, 0).line(0.02, 0, 0, 0.02, 1, 0); const g = w.mesh(m); g.position.set(k.at[0], 0, k.at[2]); group.add(g); return g; });
  let last = NaN;
  return { group, update(f) {
    [q.a, q.b].forEach((id, i) => { const y = f.at(id).y + tie[i]!, g = ropes[i]!; g.position.y = y; g.scale.y = Math.max(0.05, top - y); });
    const y = f.at(q.a).y, moved = y !== last; last = y;
    for (const w of wheels) w.rotation.z = -(y - a[1]) / R;
    return moved;
  } };
}

/** The plank is the bridge. Trays with a notch hang beside it, and the load hangs in a net under the far end. */
function seesaw(q: Of<'seesaw'>, m: THREE.Material, floor: number): MechView {
  const L = beamReach(q), group = new THREE.Group(), beam = new THREE.Group(), d = new Drawing(), base = new Drawing(seeded(5)), W = q.width;
  group.position.set(...q.pivot); if (q.axis === 'z') group.rotation.y = -PI / 2; group.add(beam);
  // Along +x is the player's side. In the group +z is then the side of the trays, or its mirror.
  const side = (q.axis === 'z' ? -1 : 1) * q.side;
  d.weight = 1.6;
  for (const s of [-1, 1]) d.box(2 * L, 0.2, 0.09, 0, -0.1, s * (W / 2 - 0.045), 'wood2', WD);
  const n = Math.round((2 * L) / 0.34); d.weight = 1; for (let i = 0; i < n; i++) d.box((2 * L) / n - 0.014, 0.05, W - 0.02, -L + ((i + 0.5) * 2 * L) / n, -0.026, 0, i % 3 ? 'wood' : 'wood2', WD);
  d.weight = 1.5; d.cyl(0.07, 0.07, W + 0.24, 0, -0.16, 0, 'brass', PL, PI / 2, 0, 12);
  const trays = q.notches.map((x, i) => {
    const t = new Drawing(seeded(i + 3)); t.weight = 1.5;
    t.box(0.9, 0.05, 0.9, 0, -0.075, 0, 'brass'); for (const s of [-1, 1]) t.box(0.9, 0.05, 0.03, 0, -0.026, s * 0.435, 'copper').box(0.03, 0.05, 0.9, s * 0.435, -0.026, 0, 'copper');
    // An arm to the plank, with as many strokes as the notch is far.
    const arm = Math.abs(side) - 0.45 - W / 2, z = -Math.sign(side) * (0.45 + arm / 2); if (arm > 0.02) t.box(0.12, 0.07, arm + 0.06, 0, -0.1, z, 'iron');
    for (let k = 0; k < i + 1; k++) t.line((k - i / 2) * 0.08, -0.012, -Math.sign(side) * 0.3, (k - i / 2) * 0.08, -0.012, -Math.sign(side) * 0.16);
    const g = t.mesh(m); group.add(g); return { g, x };
  });
  beam.add(d.mesh(m));
  // The load: crates in a net, always hanging straight down.
  const load = new Drawing(seeded(8)), k = Math.max(1, Math.round(q.preload.mass)), room = Math.max(1.2, q.pivot[1] - floor);
  load.weight = 1.5;
  const c = Math.max(1, Math.ceil(Math.cbrt(k))), rows = Math.ceil(k / (c * c)), s = Math.min(0.8, (room - 0.9) / rows, (W + 1.2) / c);
  for (let i = 0; i < k; i++) { const x = (i % c) - (c - 1) / 2, z = (Math.floor(i / c) % c) - (c - 1) / 2, y = Math.floor(i / (c * c)); load.box(s * 0.98, s * 0.98, s * 0.98, x * s, -0.6 - (rows - y - 0.5) * s, z * s, (i * 7) % 3 ? 'wood' : 'wood2', WD); }
  load.weight = 0.8;
  const r = (c * s) / 2 + 0.03, low = -0.6 - rows * s - 0.03, up = -0.58;
  for (const u of [-1, -0.33, 0.33, 1]) for (const v of [-1, 1]) { load.line(0, -0.2, 0, u * r, up, v * r, u * r, low, v * r); load.line(0, -0.2, 0, v * r, up, u * r, v * r, low, u * r); load.line(-r, low, u * r, r, low, u * r); }
  for (let y = up; y > low; y -= 0.4) load.line(-r, y, -r, r, y, -r, r, y, r, -r, y, r, -r, y, -r);
  const net = load.mesh(m); group.add(net);
  // Two iron feet carry the pivot.
  base.weight = 1.5; const h = Math.max(0.3, q.pivot[1] - floor);
  for (const z of [-1, 1]) for (const x of [-1, 1]) base.box(0.09, Math.hypot(h, 0.5), 0.09, x * 0.25, -h / 2 - 0.08, z * (W / 2 + 0.08), 'iron', PL, 0, 0, x * Math.atan2(0.5, h));
  base.box(1.2, 0.08, W + 0.4, 0, -h + 0.04, 0, 'dark', WD); group.add(base.mesh(m));
  let last = NaN;
  return { group, update(f) {
    const v = value(f, q.id), a = q.tilt * v; if (v === last) return false; last = v;
    beam.rotation.z = -a;
    for (const t of trays) t.g.position.set(t.x, -Math.sin(a) * t.x, side);
    net.position.set(-q.preload.at, Math.sin(a) * q.preload.at, 0);
    return true;
  } };
}

/** The moving parts of a room. Zones and the like have nothing to see. */
export function mechanismViews(l: LevelData, m: THREE.Material): Map<string, MechView> {
  const out = new Map<string, MechView>(), floor = l.bounds.min[1];
  for (const q of l.mechanisms) {
    const v = q.type === 'button' ? button(q, m) : q.type === 'door' ? door(q, m) : q.type === 'barricade' ? barricade(q, m, floorUnder(l, q.min, floor)) : q.type === 'pulley' ? pulley(q, m, l) : q.type === 'seesaw' ? seesaw(q, m, floor) : null;
    if (v) out.set(q.id, v);
  }
  return out;
}
/** The highest floor below a point. */
const floorUnder = (l: LevelData, p: V3, low: number): number => l.solids.reduce((y, s) => (s.look !== 'none' && s.max[1] <= p[1] + 0.05 && s.max[1] > y && p[0] >= s.min[0] - 0.5 && p[0] <= s.max[0] + 0.5 && p[2] >= s.min[2] - 0.5 && p[2] <= s.max[2] + 0.5 ? s.max[1] : y), low);
