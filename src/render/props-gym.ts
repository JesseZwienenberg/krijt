import * as THREE from 'three';
import { KIND, T } from './draw';
import { num, type Draw } from './prop-kit';

const { wood: WD, plain: PL } = KIND, PI = Math.PI;

/** Gym and workshop. */
export const GYM: Record<string, Draw> = {
  wallbars(d, o) {
    const w = num(o, 'w', 1.8), h = num(o, 'h', 2.8), n = Math.max(1, Math.round(w / 0.9));
    for (let i = 0; i <= n; i++) d.box(0.06, h, 0.14, -w / 2 + (i * w) / n, h / 2, 0.09, 'wood2', WD);
    for (let y = 0.18; y < h - 0.05; y += 0.2) d.box(w, 0.036, 0.036, 0, y, y > h - 0.28 ? 0.19 : 0.12, 'wood', WD);
  },
  vault(d) {
    // Boxes that get smaller towards a leather top.
    for (let i = 0; i < 4; i++) { const k = 1 - i * 0.06; d.box(1.5 * k, 0.21, 0.62 * k, 0, 0.11 + i * 0.22, 0, i % 2 ? 'wood' : 'wood2', WD); for (const s of [-1, 1]) d.box(0.22, 0.06, 0.012, s * 0.36, 0.12 + i * 0.22, 0.31 * k, 'dark'); }
    d.box(1.26, 0.13, 0.5, 0, 0.95, 0, 'leather').box(1.3, 0.05, 0.53, 0, 0.89, 0, 'copper');
  },
  mats(d, o) { const n = num(o, 'n', 3), r = d.rnd; for (let i = 0; i < n; i++) d.box(1.9, 0.09, 1.05, r(-0.04, 0.04), 0.046 + i * 0.094, r(-0.05, 0.05), i % 2 ? 'blue' : 'slate', PL, 0, r(-0.05, 0.05)); for (const s of [-1, 1]) d.box(0.05, 0.02, 0.2, s * 0.6, n * 0.094 - 0.04, 0.55, 'oat'); },
  ropes(d, o) {
    const drop = num(o, 'drop', 3), n = num(o, 'n', 3);
    d.box(n * 0.7, 0.09, 0.12, 0, -0.045, 0, 'iron');
    for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 0.62; d.cyl(0.024, 0.024, drop, x, -drop / 2 - 0.05, 0, 'oat', PL, 0, 0, 6).cyl(0.045, 0.055, 0.1, x, -drop - 0.06, 0, 'leather', PL, 0, 0, 8); for (let y = 0.12; y < drop; y += 0.16) d.line(x - 0.024, -y, 0.012, x + 0.024, -y - 0.035, 0.018); }
  },
  hoop(d) {
    d.box(1.1, 0.8, 0.04, 0, 3.05, 0.2, 'cream', WD).box(0.1, 0.12, 0.2, 0, 2.95, 0.1, 'iron');
    d.at(T(0, 2.93, 0.225), b => b.line(-0.24, 0, 0, -0.24, 0.34, 0, 0.24, 0.34, 0, 0.24, 0, 0, -0.24, 0, 0));
    d.geo(new THREE.TorusGeometry(0.225, 0.014, 6, 24), T(0, 2.78, 0.48, PI / 2), 'copper', PL, 0);
    for (let i = 0; i < 12; i++) { const a = (i * PI) / 6, b = a + PI / 12, c = a + PI / 6, P = (q: number, r: number, y: number): [number, number, number] => [Math.cos(q) * r, 2.78 - y, 0.48 + Math.sin(q) * r]; d.line(...P(a, 0.22, 0), ...P(b, 0.17, 0.17), ...P(a, 0.13, 0.36)); d.line(...P(c, 0.22, 0), ...P(b, 0.17, 0.17), ...P(c, 0.13, 0.36)); }
  },
  workbench(d, o) {
    const w = num(o, 'w', 2);
    d.box(w, 0.1, 0.72, 0, 0.86, 0.38, 'wood', WD).box(w - 0.2, 0.05, 0.56, 0, 0.24, 0.38, 'wood2', WD);
    for (const s of [-1, 1]) for (const z of [0.1, 0.66]) d.box(0.1, 0.82, 0.1, s * (w / 2 - 0.12), 0.41, z, 'wood2', WD);
    // The vice.
    d.at(T(w / 2 - 0.35, 0.84, 0.76), b => { b.box(0.26, 0.2, 0.05, 0, 0, 0.02, 'iron').box(0.26, 0.2, 0.05, 0, 0, 0.14, 'iron').cyl(0.018, 0.018, 0.26, 0, -0.03, 0.2, 'iron', PL, PI / 2, 0, 8).cyl(0.01, 0.01, 0.28, 0, -0.03, 0.32, 'brass', PL, 0, PI / 2, 6); });
    // A plane, shavings, and a saw that was put down.
    d.at(T(-w * 0.2, 0.91, 0.4, 0, 0.3), b => { b.box(0.36, 0.07, 0.08, 0, 0.035, 0, 'copper', WD).box(0.03, 0.12, 0.05, 0.13, 0.1, 0, 'dark', WD, 0, 0, -0.2).geo(new THREE.SphereGeometry(0.028, 8, 6), T(-0.12, 0.1, 0), 'dark', PL, 0); });
    for (let i = 0; i < 6; i++) d.geo(new THREE.TorusGeometry(0.035, 0.009, 3, 10, 5), T(d.rnd(-w / 2.4, w / 5), 0.94, d.rnd(0.15, 0.62), d.rnd(3), d.rnd(3)), 'sand', PL, 0);
    d.box(0.7, 0.05, 0.2, -w * 0.12, 0.29, 0.38, 'wood', WD, 0, 0.1).box(0.6, 0.05, 0.16, -w * 0.1, 0.34, 0.4, 'sand', WD, 0, -0.12);
  },
  toolboard(d, o) {
    const w = num(o, 'w', 1.8), z = 0.06;
    d.box(w, 1, 0.04, 0, 1.75, 0.02, 'oat', WD);
    const x0 = -w / 2 + 0.2;
    d.at(T(x0, 1.95, z), b => b.box(0.035, 0.42, 0.03, 0, -0.1, 0, 'wood', WD).box(0.18, 0.075, 0.06, 0, 0.13, 0.01, 'iron'));
    d.at(T(x0 + 0.4, 1.85, z), b => { const s = new THREE.Shape([[-0.06, 0.18], [0.06, 0.18], [0.02, -0.4], [-0.02, -0.4]].map(([x, y]) => new THREE.Vector2(x, y))); b.geo(new THREE.ShapeGeometry(s), T(0, 0, 0), 'radiator', PL, 10).box(0.12, 0.13, 0.03, 0, 0.24, 0.005, 'copper', WD); });
    for (let i = 0; i < 4; i++) d.at(T(x0 + 0.72 + i * 0.12, 1.92, z), b => b.box(0.03, 0.15, 0.03, 0, 0.05, 0, (['ochre', 'green', 'blue', 'plum'] as const)[i]!).box(0.014, 0.2 + i * 0.03, 0.008, 0, -0.12, 0, 'iron'));
    if (w > 1.5) { d.geo(new THREE.TorusGeometry(0.13, 0.014, 4, 18, 4.2), T(w / 2 - 0.25, 1.95, z, 0, 0, -0.5), 'iron', PL, 0); d.at(T(w / 2 - 0.3, 1.48, z), b => b.box(0.36, 0.035, 0.02, 0, 0, 0, 'wood', WD).box(0.035, 0.24, 0.02, -0.16, 0.1, 0, 'iron')); }
    // An outline where one tool is missing.
    d.line(x0 - 0.05, 1.5, z - 0.018, x0 + 0.24, 1.5, z - 0.018, x0 + 0.24, 1.42, z - 0.018, x0 - 0.05, 1.42, z - 0.018, x0 - 0.05, 1.5, z - 0.018);
  },
  sawhorse(d) { d.box(1.1, 0.09, 0.1, 0, 0.68, 0, 'wood', WD); for (const x of [-1, 1]) for (const z of [-1, 1]) d.box(0.06, 0.72, 0.05, x * 0.42, 0.33, z * 0.15, 'wood2', WD, z * -0.4); d.box(1.7, 0.03, 0.22, 0.1, 0.74, 0, 'sand', WD, 0, 0.12); },
  dumbbells(d) {
    d.box(0.9, 0.05, 0.3, 0, 0.3, 0, 'wood2', WD); for (const s of [-1, 1]) d.box(0.05, 0.3, 0.3, s * 0.4, 0.15, 0, 'wood2', WD);
    [0.05, 0.07, 0.09].forEach((r, i) => { const x = -0.28 + i * 0.28; d.cyl(0.014, 0.014, 0.22, x, 0.325 + r, 0, 'brass', PL, PI / 2, 0, 6); for (const s of [-1, 1]) d.geo(new THREE.SphereGeometry(r, 10, 7), T(x, 0.325 + r, s * 0.1), 'iron', PL, 0); });
  },
  bigpencil(d, o) {
    // Lies along x, far too large.
    const l = num(o, 'l', 3), r = 0.17;
    d.at(T(0, r * 0.88, 0), b => { b.geo(new THREE.CylinderGeometry(r, r, l * 0.8, 6), T(0, 0, 0, 0, 0, PI / 2), 'ochre', WD, 30).geo(new THREE.CylinderGeometry(r, 0.045, l * 0.14, 6), T(-l * 0.47, 0, 0, 0, 0, PI / 2 + PI), 'sand', WD, 30).geo(new THREE.ConeGeometry(0.045, l * 0.045, 6), T(-l * 0.56, 0, 0, 0, 0, PI / 2), 'slate', PL, 30).cyl(r * 1.02, r * 1.02, 0.14, l * 0.42, 0, 0, 'brass', PL, 0, PI / 2, 12).cyl(r * 0.94, r * 0.94, 0.14, l * 0.46, 0, 0, 'oat', PL, 0, PI / 2, 12); });
  },
  ruler(d, o) {
    // Leans against a wall behind it.
    const l = num(o, 'l', 3);
    d.at(T(0, 0, 0.55, -0.17), b => { b.box(0.34, l, 0.035, 0, l / 2, 0, 'sand', WD); for (let i = 1; i < l * 10; i++) { const k = i % 10 === 0 ? 0.2 : i % 5 === 0 ? 0.13 : 0.08; b.line(-0.17, i / 10, 0.019, -0.17 + k, i / 10, 0.019); } });
  },
};
