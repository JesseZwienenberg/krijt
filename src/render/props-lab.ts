import * as THREE from 'three';
import { Drawing, KIND, T } from './draw';
import type { Paint } from './palette';
import { books, num, type Draw } from './prop-kit';

const { wood: WD, plain: PL } = KIND, PI = Math.PI;
const ball = (r: number, a = 12, b = 8): THREE.BufferGeometry => new THREE.SphereGeometry(r, a, b);

function ladder(d: Drawing, h: number, w = 0.46): void {
  for (const s of [-1, 1]) d.box(0.045, h, 0.06, (s * w) / 2, h / 2, 0, 'wood', WD);
  for (let y = 0.28; y < h - 0.08; y += 0.3) d.box(w - 0.04, 0.035, 0.04, 0, y, 0, 'wood2', WD);
}
/** Glass on a bench: only its outline and what is in it. */
function flask(d: Drawing, x: number, z: number, r: number, c: Paint): void {
  d.geo(ball(r, 12, 7), T(x, r * 0.95, z), c, PL, 0).cyl(r * 0.28, r * 0.34, r * 1.5, x, r * 2.3, z, 'radiator', PL, 0, 0, 8).cyl(r * 0.4, r * 0.4, 0.012, x, r * 3.05, z, 'cream', PL, 0, 0, 8);
  d.geo(new THREE.TorusGeometry(r, 0.004, 3, 16), T(x, r * 0.95, z, PI / 2), 'iron', PL, 0);
}

/** Library and physics lab. */
export const LAB: Record<string, Draw> = {
  bookwall(d, o) {
    const w = num(o, 'w', 3), h = num(o, 'h', 3.6), n = Math.round(h / 0.42), cols = Math.max(1, Math.round(w / 1.1)), cw = w / cols;
    d.box(w, h, 0.03, 0, h / 2, 0.015, 'dark', WD).box(w + 0.12, 0.1, 0.42, 0, h + 0.02, 0.2, 'wood2', WD).box(w, 0.12, 0.38, 0, 0.06, 0.19, 'wood2', WD);
    for (let c = 0; c <= cols; c++) d.box(0.055, h, 0.36, -w / 2 + c * cw, h / 2, 0.19, 'wood2', WD);
    for (let c = 0; c < cols; c++) for (let i = 0; i < n; i++) {
      const y = 0.12 + (i * (h - 0.14)) / n, x0 = -w / 2 + c * cw + 0.05; if (i) d.box(cw - 0.06, 0.035, 0.33, x0 + cw / 2 - 0.05, y, 0.19, 'wood2', WD);
      // Whole blocks of books with a few loose ones keep a tall wall cheap.
      const gap = d.rnd(); if (gap > 0.93) continue;
      row(d, x0, x0 + cw - 0.1 - (gap > 0.6 ? d.rnd(0.1, 0.4) : 0.02), y + 0.02, 0.19, ((h / n) * 0.76));
    }
    if (o.ladder) { d.cyl(0.018, 0.018, w, 0, Math.min(h - 0.3, 2.9), 0.43, 'brass', PL, 0, PI / 2, 6); d.at(T(w * 0.22, 0, 0.82, -0.14), b => ladder(b, Math.min(h - 0.2, 3))); }
  },
  ladder(d, o) { d.at(T(0, 0, 0.5, -0.16), b => ladder(b, num(o, 'h', 2.6))); },
  readingtable(d, o) {
    const w = num(o, 'w', 2);
    d.box(w, 0.06, 0.9, 0, 0.76, 0, 'wood', WD).box(w - 0.2, 0.1, 0.7, 0, 0.68, 0, 'wood2', WD);
    for (const s of [-1, 1]) d.box(0.09, 0.7, 0.62, s * (w / 2 - 0.2), 0.35, 0, 'wood2', WD).box(0.16, 0.06, 0.8, s * (w / 2 - 0.2), 0.03, 0, 'dark', WD);
    for (let x = -w / 2 + 0.5; x < w / 2 - 0.3; x += 1) {
      d.cyl(0.07, 0.09, 0.025, x, 0.8, -0.1, 'brass', PL, 0, 0, 10).cyl(0.012, 0.012, 0.3, x, 0.95, -0.1, 'brass', PL, 0, 0, 6).geo(new THREE.CylinderGeometry(0.075, 0.075, 0.3, 10, 1, false, 0, PI), T(x, 1.07, -0.1, 0, 0, PI / 2), 'green', PL, 40);
      d.at(T(x + 0.38, 0.795, 0.12, 0, d.rnd(-0.5, 0.5)), b => { for (const s of [-1, 1]) b.box(0.17, 0.03, 0.25, s * 0.088, 0.012, 0, 'paper', PL, 0, 0, s * -0.09); b.box(0.37, 0.01, 0.27, 0, -0.002, 0, 'blue'); });
    }
    books(d, -w / 2 + 0.08, -w / 2 + 0.36, 0.79, 0.24, 0.28);
  },
  labbench(d, o) {
    const w = num(o, 'w', 2.4);
    d.box(w, 0.07, 0.8, 0, 0.88, 0.4, 'slate').box(w - 0.1, 0.84, 0.66, 0, 0.42, 0.38, 'wood2', WD);
    const n = Math.max(2, Math.round(w / 0.6));
    for (let i = 0; i < n; i++) { const x = -w / 2 + 0.05 + ((i + 0.5) * (w - 0.1)) / n, k = (w - 0.1) / n - 0.06; d.box(k, 0.16, 0.02, x, 0.72, 0.715, 'wood', WD).box(k, 0.5, 0.02, x, 0.35, 0.715, 'wood', WD).box(0.1, 0.02, 0.02, x, 0.72, 0.735, 'brass'); }
    d.at(T(-w * 0.3, 0.915, 0.4), b => LAB.flasks!(b, {}));
    if (w > 1.8) d.at(T(w * 0.28, 0.915, 0.4), b => LAB.scales!(b, {}));
  },
  flasks(d) {
    flask(d, -0.22, 0, 0.09, 'sea'); flask(d, 0.2, 0.08, 0.07, 'ochre');
    // A retort on a stand, with a burner under it.
    d.box(0.22, 0.02, 0.16, 0, 0.01, -0.12, 'iron').cyl(0.008, 0.008, 0.6, 0.08, 0.3, -0.16, 'iron', PL, 0, 0, 5).box(0.2, 0.014, 0.014, 0, 0.33, -0.15, 'iron').geo(ball(0.075), T(-0.06, 0.4, -0.13), 'leaf', PL, 0).cyl(0.03, 0.045, 0.1, -0.06, 0.07, -0.13, 'brass', PL, 0, 0, 8);
    d.line(-0.02, 0.46, -0.13, 0.1, 0.5, -0.1, 0.19, 0.3, 0.04);
    d.box(0.3, 0.09, 0.05, 0.02, 0.1, 0.18, 'wood', WD);
    (['blue', 'plum', 'sand', 'green'] as const).forEach((c, i) => d.cyl(0.013, 0.013, 0.16, -0.09 + i * 0.075, 0.13, 0.18, c, PL, 0, 0, 7));
  },
  orrery(d) {
    d.cyl(0.22, 0.28, 0.07, 0, 0.035, 0, 'dark', WD).cyl(0.03, 0.05, 1.0, 0, 0.55, 0, 'wood2', WD).geo(ball(0.17, 16, 10), T(0, 1.2, 0), 'ochre', PL, 0).cyl(0.012, 0.012, 0.2, 0, 1.08, 0, 'brass', PL, 0, 0, 6);
    ([[0.34, 0.045, 'oat', 0.5], [0.5, 0.06, 'sea', 2.1], [0.68, 0.05, 'copper', 3.9], [0.92, 0.11, 'sand', 5.2]] as const).forEach(([r, s, c, a], i) => {
      const y = 1.02 - i * 0.05, x = Math.cos(a) * r, z = Math.sin(a) * r;
      d.geo(new THREE.TorusGeometry(r, 0.006, 4, 40), T(0, y, 0, PI / 2), 'brass', PL, 0).box(r, 0.012, 0.012, x / 2, y, z / 2, 'brass', PL, 0, -a).cyl(0.006, 0.006, 0.18, x, y + 0.09, z, 'brass', PL, 0, 0, 5).geo(ball(s), T(x, y + 0.18 + s, z), c, PL, 0);
      if (i === 3) d.geo(new THREE.TorusGeometry(s * 1.7, 0.012, 3, 24), T(x, y + 0.18 + s, z, 1.2, 0.2), 'cream', PL, 50);
    });
  },
  cradle(d) {
    d.box(0.5, 0.03, 0.26, 0, 0.015, 0, 'dark', WD);
    for (const z of [-1, 1]) { for (const x of [-1, 1]) d.box(0.016, 0.36, 0.016, x * 0.22, 0.2, z * 0.11, 'brass'); d.box(0.46, 0.016, 0.016, 0, 0.385, z * 0.11, 'brass'); }
    for (let i = 0; i < 5; i++) { const out = i === 0 ? 0.11 : 0, x = -0.124 + i * 0.062 - out, y = 0.12 + out * 0.5; d.geo(ball(0.031, 10, 7), T(x, y, 0), 'iron', PL, 0); for (const z of [-1, 1]) d.line(-0.124 + i * 0.062, 0.38, z * 0.11, x, y + 0.03, 0); }
  },
  scales(d) {
    d.box(0.34, 0.04, 0.16, 0, 0.02, 0, 'wood2', WD).cyl(0.012, 0.018, 0.4, 0, 0.23, 0, 'brass', PL, 0, 0, 7).box(0.52, 0.018, 0.018, 0, 0.42, 0, 'brass', PL, 0, 0, 0.09).geo(ball(0.022, 8, 6), T(0, 0.44, 0), 'brass', PL, 0);
    for (const s of [-1, 1]) { const y = 0.42 + s * 0.023, x = s * 0.25; d.cyl(0.085, 0.05, 0.025, x, y - 0.24, 0, 'brass', PL, 0, 0, 12); for (const k of [-1, 1]) d.line(x, y, 0, x + k * 0.08, y - 0.23, 0); }
    d.box(0.06, 0.06, 0.06, -0.25, 0.2, 0, 'copper').box(0.045, 0.045, 0.045, 0.24, 0.245, 0, 'iron');
  },
  cardindex(d) {
    d.box(1.1, 1.2, 0.46, 0, 0.7, 0.24, 'wood2', WD).box(1.18, 0.05, 0.52, 0, 1.32, 0.25, 'wood', WD);
    for (const x of [-0.48, 0.48]) for (const z of [0.07, 0.41]) d.box(0.06, 0.12, 0.06, x, 0.06, z, 'dark', WD);
    for (let y = 0; y < 5; y++) for (let x = 0; x < 4; x++) { const out = x === 2 && y === 3 ? 0.2 : 0, X = -0.39 + x * 0.26, Y = 0.24 + y * 0.225; d.box(0.235, 0.195, 0.02 + out, X, Y, 0.475 + out / 2, 'wood', WD).box(0.1, 0.05, 0.012, X, Y + 0.03, 0.49 + out, 'cream').box(0.05, 0.016, 0.02, X, Y - 0.04, 0.495 + out, 'brass', PL, 0, 0, 0, false); if (out) d.box(0.2, 0.05, 0.16, X, Y + 0.1, 0.56, 'paper'); }
  },
  pulleys(d) {
    // A demonstration on a wall board: one weight held by a smaller one.
    d.box(1.5, 0.12, 0.08, 0, 2.9, 0.04, 'wood2', WD);
    const wheel = (x: number, y: number, r: number): void => { d.geo(new THREE.CylinderGeometry(r, r, 0.05, 18), T(x, y, 0.13, PI / 2), 'wood', WD, 50).geo(new THREE.TorusGeometry(r, 0.012, 5, 22), T(x, y, 0.13), 'brass', PL, 0).cyl(0.02, 0.02, 0.1, x, y, 0.14, 'iron', PL, PI / 2, 0, 8); for (const a of [0, PI / 3, (2 * PI) / 3]) d.line(x - Math.cos(a) * r, y - Math.sin(a) * r, 0.158, x + Math.cos(a) * r, y + Math.sin(a) * r, 0.158); };
    wheel(-0.4, 2.62, 0.17); wheel(0.32, 2.62, 0.17); wheel(-0.04, 1.75, 0.13);
    d.line(-0.4, 2.85, 0.13, -0.4, 2.62, 0.13); d.line(0.32, 2.85, 0.13, 0.32, 2.62, 0.13);
    d.line(-0.57, 2.62, 0.13, -0.57, 1.2, 0.13); d.line(-0.23, 2.62, 0.13, -0.17, 1.75, 0.13); d.line(0.09, 1.75, 0.13, 0.15, 2.62, 0.13); d.line(0.49, 2.62, 0.13, 0.49, 1.95, 0.13);
    d.line(-0.04, 1.75, 0.13, -0.04, 1.5, 0.13); d.box(0.3, 0.3, 0.2, -0.04, 1.35, 0.13, 'iron').cyl(0.05, 0.07, 0.16, -0.57, 1.12, 0.13, 'brass', PL, 0, 0, 10).cyl(0.05, 0.07, 0.16, 0.49, 1.87, 0.13, 'brass', PL, 0, 0, 10);
  },
  telescope(d) {
    for (let i = 0; i < 3; i++) { const a = (i * 2 * PI) / 3 + 0.4; d.at(T(Math.cos(a) * 0.24, 0.55, Math.sin(a) * 0.24, Math.sin(a) * -0.42, 0, Math.cos(a) * 0.42), b => b.box(0.045, 1.22, 0.045, 0, 0, 0, 'wood2', WD)); }
    d.at(T(0, 1.2, 0, 0.55), b => { b.cyl(0.075, 0.075, 0.7, 0, 0, 0.15, 'brass', PL, PI / 2, 0, 14).cyl(0.055, 0.055, 0.4, 0, 0, -0.38, 'copper', PL, PI / 2, 0, 12).cyl(0.092, 0.092, 0.05, 0, 0, 0.5, 'dark', PL, PI / 2, 0, 14).cyl(0.04, 0.05, 0.08, 0, 0, -0.62, 'dark', PL, PI / 2, 0, 10); });
    d.geo(ball(0.07), T(0, 1.12, 0), 'iron', PL, 0);
  },
};

/** A shelf of books: solid runs with drawn spines, and a leaning one here and there. */
function row(d: Drawing, x0: number, x1: number, y: number, z: number, h: number): void {
  const P: Paint[] = ['blue', 'ochre', 'green', 'plum', 'oat', 'slate', 'copper'];
  for (let x = x0; x < x1 - 0.05; ) {
    const w = Math.min(x1 - x, d.rnd(0.12, 0.3)), t = h * d.rnd(0.74, 1), c = P[Math.floor(d.rnd(P.length))]!;
    d.box(w, t, 0.22, x + w / 2, y + t / 2, z, c, PL, 0, 0, 0, false);
    // Only the front is ever seen, so only the front gets lines.
    const f = z + 0.112; d.line(x, y, f, x, y + t, f, x + w, y + t, f, x + w, y, f);
    for (let i = 1, n = Math.round(w / 0.055); i < n; i++) d.line(x + (i * w) / n, y, f, x + (i * w) / n, y + t, f);
    x += w + 0.008;
  }
}
