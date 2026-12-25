import * as THREE from 'three';
import { Drawing, KIND, T } from './draw';
import { num, type Draw } from './prop-kit';

const { wood: WD, plain: PL, plaster: PLA, light: LI } = KIND, PI = Math.PI;

/** A dashed pencil line: something that is planned, or gone. */
function dashed(d: Drawing, a: [number, number, number], b: [number, number, number], gap = 0.13): void {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(1, Math.round(l / gap)), P = (t: number): number[] => a.map((c, i) => c + (b[i]! - c) * t);
  for (let i = 0; i < n; i++) d.line(...P((i + 0.12) / n), ...P((i + 0.7) / n));
}
const frame = (d: Drawing, w: number, h: number, l: number, x: number, y: number, z: number, over = 0.12): void => {
  const X = [x - w / 2, x + w / 2], Y = [y, y + h], Z = [z - l / 2, z + l / 2];
  for (const u of Y) for (const v of Z) d.line(X[0]! - over, u, v, X[1]! + over, u, v);
  for (const u of X) for (const v of Z) d.line(u, Y[0]!, v, u, Y[1]! + over, v);
  for (const u of X) for (const v of Y) d.line(u, v, Z[0]! - over, u, v, Z[1]! + over);
};

/** Corridor and front hall. */
export const HALL: Record<string, Draw> = {
  classdoor(d, o) {
    const w = 1.1, h = 2.2;
    for (const s of [-1, 1]) d.box(0.12, h + 0.06, 0.16, s * (w / 2 + 0.06), h / 2 + 0.03, 0.05, 'cream', WD);
    d.box(w + 0.36, 0.14, 0.2, 0, h + 0.1, 0.06, 'cream', WD);
    if (o.glyph) { d.box(0.66, 0.51, 0.04, 0, 2.62, 0.02, 'wood2', WD).box(0.044, 0.51, 0.66, 0, 2.72, 0.5, 'wood2', WD).box(0.03, 0.03, 0.86, 0, 3.0, 0.43, 'iron'); }
    // There is a way through the wall here, and the door in it is a mechanism.
    if (o.open) return;
    d.box(w, h, 0.05, 0, h / 2, 0.02, 'green', WD);
    d.box(w - 0.34, 0.6, 0.02, 0, 0.5, 0.05, 'leaf', WD).box(w - 0.34, 0.85, 0.02, 0, 1.45, 0.05, o.light ? 'lamp' : 'slate', o.light ? LI : PL).box(0.03, 0.85, 0.03, 0, 1.45, 0.06, 'cream', WD).box(w - 0.34, 0.03, 0.03, 0, 1.45, 0.06, 'cream', WD);
    d.geo(new THREE.SphereGeometry(0.04, 10, 8), T(w / 2 - 0.12, 1.0, 0.09), 'brass', PL, 0).box(0.05, 0.14, 0.012, w / 2 - 0.12, 0.96, 0.05, 'brass');
    // Light under the door, and the strip of it on the floor.
    if (o.light) { d.geo(new THREE.PlaneGeometry(w - 0.04, 0.035), T(0, 0.018, 0.047), 'lamp', LI, 0); const g = new THREE.BufferGeometry().setFromPoints([[-0.5, 0], [0.5, 0], [0.72, 0.5], [-0.72, 0.5]].map(([x, z]) => new THREE.Vector3(x, 0.004, z))); g.setIndex([0, 3, 2, 0, 2, 1]); g.computeVertexNormals(); d.geo(g, T(), 'lamp', LI, 0); }
  },
  lockers(d, o) {
    const n = num(o, 'n', 5), w = 0.38;
    d.box(n * w, 0.1, 0.42, 0, 0.05, 0.22, 'dark');
    for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * w; d.box(w, 1.75, 0.42, x, 0.975, 0.22, i % 3 === 1 ? 'sea' : 'tile').box(w - 0.06, 1.62, 0.015, x, 0.975, 0.437, i % 3 === 1 ? 'sea' : 'tile'); for (let k = 0; k < 4; k++) d.line(x - 0.1, 1.58 + k * 0.045, 0.447, x + 0.1, 1.58 + k * 0.045, 0.447); d.box(0.02, 0.1, 0.03, x + 0.12, 1.02, 0.45, 'brass').box(0.12, 0.05, 0.008, x, 1.44, 0.447, 'cream'); }
  },
  notices(d) {
    d.box(1.5, 1, 0.04, 0, 1.65, 0.02, 'copper', PLA).box(1.58, 0.06, 0.07, 0, 2.17, 0.03, 'wood2', WD).box(1.58, 0.06, 0.07, 0, 1.13, 0.03, 'wood2', WD); for (const s of [-1, 1]) d.box(0.06, 1.1, 0.07, s * 0.77, 1.65, 0.03, 'wood2', WD);
    const r = d.rnd;
    ([[-0.5, 1.85, 0.3, 0.4], [-0.1, 1.7, 0.34, 0.26], [0.3, 1.9, 0.22, 0.3], [0.52, 1.5, 0.28, 0.38], [-0.45, 1.36, 0.36, 0.26], [0.1, 1.38, 0.2, 0.28]] as const).forEach(([x, y, w, h], i) => d.at(T(x, y, 0.045, 0, 0, r(-0.08, 0.08)), b => { b.box(w, h, 0.004, 0, 0, 0, i === 2 ? 'sand' : i === 4 ? 'oat' : 'paper'); for (let k = 0; k < 4; k++) b.line(-w * 0.36, h * (0.28 - k * 0.16), 0.004, w * r(0.05, 0.38), h * (0.28 - k * 0.16), 0.004); b.geo(new THREE.SphereGeometry(0.014, 6, 5), T(0, h * 0.44, 0.008), 'brass', PL, 0); }));
  },
  bell(d) { d.box(0.16, 0.26, 0.06, 0, 2.85, 0.03, 'wood2', WD).geo(new THREE.SphereGeometry(0.14, 16, 7, 0, PI * 2, 0, PI / 2), T(0, 2.68, 0.06, PI / 2), 'brass', PL, 50).geo(new THREE.SphereGeometry(0.025, 8, 6), T(0, 2.68, 0.21), 'iron', PL, 0).box(0.02, 0.16, 0.02, 0.1, 2.82, 0.1, 'iron', PL, 0, 0, 0.5); d.line(0, 2.98, 0.03, 0, 3.6, 0.01); },
  plant(d) {
    d.cyl(0.2, 0.14, 0.34, 0, 0.17, 0, 'copper', PL, 0, 0, 12).cyl(0.22, 0.22, 0.05, 0, 0.35, 0, 'copper', PL, 0, 0, 12).cyl(0.012, 0.02, 0.5, 0, 0.6, 0, 'wood2', PL, 0, 0, 5);
    for (let i = 0; i < 13; i++) { const a = i * 2.4, r = 0.13 + (i % 4) * 0.045, y = 0.62 + i * 0.05; d.at(T(Math.cos(a) * r, y, Math.sin(a) * r, 0, -a), b => b.geo(leaf(0.34 - i * 0.01), T(0, 0, 0, 0, 0, 0.5 - i * 0.05), i % 3 ? 'leaf' : 'green', PL, 10)); }
  },
  trophies(d) {
    d.box(1.5, 1.9, 0.04, 0, 0.95, 0.02, 'dark', WD).box(1.5, 0.5, 0.42, 0, 0.25, 0.21, 'wood2', WD); for (const y of [0.98, 1.42, 1.88]) d.box(1.5, 0.04, 0.42, 0, y, 0.21, 'wood2', WD); for (const s of [-1, 1]) d.box(0.05, 1.9, 0.42, s * 0.75, 0.95, 0.21, 'wood2', WD);
    ([[-0.45, 0.5, 1], [0, 0.5, 1.25], [0.44, 0.5, 0.85], [-0.3, 1.0, 0.9], [0.3, 1.0, 1.1], [0, 1.44, 1]] as const).forEach(([x, y, k], i) => d.at(T(x, y, 0.22, 0, 0, 0, k), b => { b.box(0.12, 0.05, 0.12, 0, 0.025, 0, 'dark').cyl(0.015, 0.03, 0.08, 0, 0.09, 0, i % 2 ? 'radiator' : 'brass', PL, 0, 0, 8).cyl(0.085, 0.035, 0.15, 0, 0.2, 0, i % 2 ? 'radiator' : 'brass', PL, 0, 0, 12); for (const s of [-1, 1]) b.geo(new THREE.TorusGeometry(0.04, 0.008, 4, 10, PI), T(s * 0.08, 0.21, 0, 0, 0, s > 0 ? -PI / 2 : PI / 2), 'brass', PL, 0); }));
  },
  radiator(d, o) { const w = num(o, 'w', 1.6), n = Math.round(w / 0.16); for (let i = 0; i < n; i++) d.box(0.1, 0.62, 0.12, -w / 2 + 0.08 + i * 0.16, 0.45, 0.12, 'radiator'); d.box(w, 0.04, 0.05, 0, 0.12, 0.12, 'iron').cyl(0.018, 0.018, 0.2, w / 2, 0.1, 0.12, 'iron', PL, 0, 0, 6); },
  chandelier(d, o) {
    const y = -num(o, 'drop', 1.4); d.line(0, 0, 0, 0, y + 0.3, 0);
    d.cyl(0.03, 0.05, 0.4, 0, y + 0.12, 0, 'brass', PL, 0, 0, 8).geo(new THREE.SphereGeometry(0.09, 10, 8), T(0, y - 0.1, 0), 'brass', PL, 0).geo(new THREE.TorusGeometry(0.62, 0.02, 5, 32), T(0, y + 0.02, 0, PI / 2), 'brass', PL, 0);
    for (let i = 0; i < 8; i++) { const a = (i * PI) / 4, x = Math.cos(a), z = Math.sin(a); d.line(x * 0.05, y + 0.28, z * 0.05, x * 0.62, y + 0.03, z * 0.62); d.line(x * 0.06, y - 0.05, z * 0.06, x * 0.62, y + 0.01, z * 0.62); d.cyl(0.035, 0.02, 0.04, x * 0.62, y + 0.05, z * 0.62, 'brass', PL, 0, 0, 8); if (i !== 5) d.cyl(0.014, 0.014, 0.13, x * 0.62, y + 0.13, z * 0.62, 'lamp', PL, 0, 0, 6); }
  },
  column(d, o) {
    const h = num(o, 'h', 5);
    d.box(0.72, 0.16, 0.72, 0, 0.08, 0, 'stone', PLA).cyl(0.27, 0.32, 0.12, 0, 0.22, 0, 'stone', PLA, 0, 0, 16).geo(new THREE.CylinderGeometry(0.22, 0.26, h - 0.56, 16, 1, true), T(0, h / 2, 0), 'stone', PLA, 0).cyl(0.34, 0.24, 0.14, 0, h - 0.21, 0, 'stone', PLA, 0, 0, 16).box(0.72, 0.14, 0.72, 0, h - 0.07, 0, 'stone', PLA);
    for (let i = 0; i < 16; i++) { const a = (i * PI) / 8; d.line(Math.cos(a) * 0.26, 0.28, Math.sin(a) * 0.26, Math.cos(a) * 0.22, h - 0.28, Math.sin(a) * 0.22); }
  },
  curl(d, o) {
    // A strip of the wall comes loose at the top and rolls forward.
    const w = num(o, 'w', 0.9), h = num(o, 'h', 1.3), R = 0.13, n = 14, L = h + R * 5, P: THREE.Vector3[] = [], ix: number[] = [];
    for (let i = 0; i <= n; i++) { const s = (i / n) * L, a = Math.max(0, s - h) / R, y = s < h ? s : h + Math.sin(a) * R, z = 0.012 + (s < h ? 0.05 * (s / h) ** 3 : 0.05 + (1 - Math.cos(a)) * R); for (const x of [-1, 1]) P.push(new THREE.Vector3((x * w) / 2 + x * 0.04 * Math.sin(i * 1.7), y, z)); if (i) ix.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); }
    const g = new THREE.BufferGeometry().setFromPoints(P); g.setIndex(ix); g.computeVertexNormals();
    const back = g.clone(); back.setIndex([...ix].reverse()); back.computeVertexNormals();
    d.geo(g, T(), 'paper', PL, 0).geo(back, T(0, 0, -0.003), 'oat', PL, 0);
    for (const k of [0, 1]) for (let i = 1; i <= n; i++) d.line(...P[i * 2 - 2 + k]!.toArray(), ...P[i * 2 + k]!.toArray());
    d.line(...P[n * 2]!.toArray(), ...P[n * 2 + 1]!.toArray()); d.line(...P[0]!.toArray(), ...P[1]!.toArray());
  },
  sketch(d, o) { const w = num(o, 'w', 1), h = num(o, 'h', 1), l = num(o, 'd', 1); d.weight = 0.5; frame(d, w, h, l, 0, 0, 0); dashed(d, [-w / 2, 0, l / 2], [w / 2, h, l / 2]); dashed(d, [w / 2, 0, l / 2], [-w / 2, h, l / 2]); d.weight = 0.72; },
  missingstairs(d, o) {
    // Three steps that are not there. They climb towards the wall at the back.
    const w = num(o, 'w', 1.6), l = num(o, 'd', 2.4), H = num(o, 'h', 1.2), a = l / 3; d.weight = 0.9;
    [1, 2, 3].forEach(k => {
      const y = (H * k) / 3, z0 = l - k * a, z1 = z0 + a, y0 = (H * (k - 1)) / 3;
      for (const x of [-w / 2, w / 2]) { dashed(d, [x, y, z0], [x, y, z1]); dashed(d, [x, y0, z1], [x, y, z1]); }
      dashed(d, [-w / 2, y, z1], [w / 2, y, z1]); if (k === 3) dashed(d, [-w / 2, y, z0], [w / 2, y, z0]);
    });
    for (const x of [-w / 2, w / 2]) dashed(d, [x, 0.012, 0], [x, 0.012, l]); dashed(d, [-w / 2, 0.012, l], [w / 2, 0.012, l]);
    d.weight = 0.72;
  },
  rubble(d) { const r = d.rnd; for (let i = 0; i < 14; i++) { const s = r(0.06, 0.26) * (i < 4 ? 1.3 : 0.8), a = r(6.28), q = Math.sqrt(r()) * 0.75; d.geo(new THREE.DodecahedronGeometry(s, 0).scale(1, 0.62, 0.8), T(Math.cos(a) * q, s * 0.42, Math.sin(a) * q * 0.7, r(3), r(3)), i % 4 ? 'stone' : 'plaster', PLA, 20); } d.box(0.9, 0.12, 0.3, 0.2, 0.2, 0.1, 'stone', PLA, 0.2, 0.5, 0.24); },
  portrait(d) { for (const s of [-1, 1]) d.box(0.98, 0.09, 0.07, 0, 2.2 + s * 0.58, 0.035, 'brass', WD).box(0.09, 1.24, 0.07, s * 0.45, 2.2, 0.035, 'brass', WD); d.line(-0.4, 2.8, 0.03, 0, 3.15, 0.01, 0.4, 2.8, 0.03); },
  marks(d, o) {
    // Pencil lines to measure a height by. The one that matters is longer.
    const h = num(o, 'h', 1.7); d.weight = 0.7; d.line(0, 0, 0.006, 0, h + 0.5, 0.006);
    for (let y = 0.1; y < h + 0.5; y += 0.1) d.line(0, y, 0.006, Math.round(y * 10) % 5 ? 0.06 : 0.13, y, 0.006);
    d.weight = 1.5; d.line(-0.32, h, 0.007, 0.5, h, 0.007); d.line(0.44, h + 0.05, 0.007, 0.5, h, 0.007, 0.44, h - 0.05, 0.007); d.weight = 0.72;
  },
  pit(d, o) { const w = num(o, 'w', 3), l = num(o, 'd', 3), r = d.rnd; d.weight = 0.6; for (const s of [-1, 1]) { for (let x = -w / 2 + 0.05; x < w / 2; x += 0.11) d.line(x, -0.02, (s * l) / 2 - s * 0.004, x + r(-0.03, 0.03), -r(0.2, 0.75), (s * l) / 2 - s * 0.004); for (let z = -l / 2 + 0.05; z < l / 2; z += 0.11) d.line((s * w) / 2 - s * 0.004, -0.02, z, (s * w) / 2 - s * 0.004, -r(0.2, 0.75), z + r(-0.03, 0.03)); } d.weight = 0.72; },
};

function leaf(l: number): THREE.BufferGeometry {
  const p = [[0, 0, 0], [l * 0.45, l * 0.12, l * 0.17], [l, -l * 0.12, 0], [l * 0.45, l * 0.12, -l * 0.17]].map(([x, y, z]) => new THREE.Vector3(x, y, z)), g = new THREE.BufferGeometry().setFromPoints(p.concat(p));
  g.setIndex([0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6]); g.computeVertexNormals(); return g;
}
