import * as THREE from 'three';
import type { BodyDef, PropDef } from '../contracts';
import { Drawing, KIND, T } from './draw';
import { seeded } from './noise';
import { BOOKS, type Paint } from './palette';
import { drawPaper } from './room';

const { wood: WD, plain: PL, light: LI } = KIND, PI = Math.PI;
type Opt = Record<string, unknown>;
const num = (o: Opt, k: string, d: number): number => (typeof o[k] === 'number' ? (o[k] as number) : d);

/** Things that stand around. They never take part in the puzzle, so they have thin lines. */
const PROPS: Record<string, (d: Drawing, o: Opt) => void> = {
  window(d, o) {
    // Centre of the opening, looking into the room along +z.
    const w = num(o, 'w', 1.7), h = num(o, 'h', 2.9), F: Paint = 'cream';
    d.geo(new THREE.PlaneGeometry(w, h), T(0, 0, -0.2), 'paper', LI, 0);
    d.at(T(0, 0, -0.12), b => {
      for (const s of [-1, 1]) b.box(w + 0.1, 0.1, 0.1, 0, s * (h / 2 - 0.05), 0, F, WD).box(0.1, h, 0.1, s * (w / 2 - 0.05), 0, 0, F, WD);
      for (let i = 1; i < 3; i++) b.box(0.05, h, 0.05, -w / 2 + (w * i) / 3, 0, 0, F, WD);
      for (let i = 1; i < 4; i++) b.box(w, 0.05, 0.05, 0, -h / 2 + (h * i) / 4, 0, F, WD);
    });
    d.box(w + 0.35, 0.06, 0.34, 0, -h / 2 - 0.03, 0.12, 'wood2', WD);
    d.cyl(0.02, 0.02, w + 1.1, 0, h / 2 + 0.2, 0.16, 'brass', PL, 0, PI / 2, 6);
    for (const s of [-1, 1]) {
      const g = new THREE.PlaneGeometry(0.62, h + 0.35, 14, 8), p = g.attributes.position!;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), pin = 1 - 0.45 * Math.exp(-((y + 0.45) ** 2) * 5); p.setX(i, x * pin); p.setZ(i, Math.sin(x * 26 + s) * 0.055 * pin); }
      g.computeVertexNormals();
      const m = T(s * (w / 2 + 0.06), 0, 0.16);
      d.geo(g, m, 'curtain', PL, 0).geo(g, m.clone().multiply(T(0, 0, 0, 0, PI)), 'curtain', PL, 0);
      const H = (h + 0.35) / 2;
      d.at(m, b => { for (const q of [-0.3, -0.15, 0, 0.15, 0.3]) b.line(q, H, 0.06, q * 0.98, 0.4, 0.06, q * 0.58, -0.45, 0.07, q * 0.98, -H, 0.06); });
    }
    if (o.radiator) { const y = -h / 2 - 0.62; for (let i = 0; i < 10; i++) d.box(0.1, 0.62, 0.12, -0.72 + i * 0.16, y, 0.12, 'radiator'); d.box(1.62, 0.04, 0.05, 0, y - 0.33, 0.12, 'iron'); }
  },
  desk(d, o) {
    const items = num(o, 'items', 0), r = d.rnd;
    d.box(1.02, 0.05, 0.62, 0, 0.76, 0, 'wood', WD, 0.06).box(1.0, 0.03, 0.5, 0, 0.6, 0.02, 'wood2', WD).box(0.94, 0.13, 0.03, 0, 0.67, -0.27, 'wood2', WD);
    for (const x of [-0.45, 0.45]) d.box(0.045, 0.74, 0.045, x, 0.37, -0.22, 'iron').box(0.045, 0.74, 0.045, x, 0.37, 0.22, 'iron').box(0.045, 0.04, 0.5, x, 0.05, 0, 'iron');
    d.box(0.9, 0.035, 0.035, 0, 0.16, -0.22, 'iron');
    if (items > 0) d.box(0.34, 0.012, 0.24, r(-0.25, 0.1), 0.8, 0.02, 'paper', PL, 0.06, r(-0.4, 0.4));
    if (items > 1) d.box(0.3, 0.05, 0.21, 0.28, 0.82, -0.05, BOOKS[Math.floor(r(BOOKS.length))]!, PL, 0.06, r(-0.5, 0.5));
    if (items > 2) d.box(0.28, 0.045, 0.2, 0.27, 0.868, -0.04, 'ochre', PL, 0.06, r(-0.5, 0.5)).cyl(0.012, 0.012, 0.2, -0.3, 0.815, 0.1, 'brass', PL, PI / 2, 0.6, 6);
    if (o.chair) d.at(T(r(-0.08, 0.08), 0, 0.55, 0, r(-0.3, 0.3)), b => PROPS.chair!(b, {}));
  },
  chair(d) {
    d.box(0.44, 0.035, 0.42, 0, 0.45, 0, 'wood', WD).box(0.42, 0.2, 0.03, 0, 0.84, 0.2, 'wood', WD, -0.12).box(0.42, 0.06, 0.03, 0, 0.64, 0.185, 'wood', WD, -0.1);
    for (const x of [-0.19, 0.19]) d.box(0.035, 0.93, 0.035, x, 0.47, 0.2, 'iron', PL, -0.05).box(0.035, 0.45, 0.035, x, 0.22, -0.18, 'iron').box(0.03, 0.03, 0.38, x, 0.14, 0, 'iron');
  },
  beam(d, o) { d.box(num(o, 'w', 6), 0.22, 0.2, 0, -0.11, 0, 'dark', WD); },
  lamp(d, o) { const y = -num(o, 'drop', 0.9); d.line(0, 0, 0, 0, y, 0); d.cyl(0.04, 0.2, 0.12, 0, y, 0, 'iron'); d.geo(new THREE.SphereGeometry(0.15, 14, 9), T(0, y - 0.12, 0), 'lamp', PL, 0); },
  teacher(d) {
    d.box(1.7, 0.07, 0.75, 0, 0.8, 0, 'wood', WD).box(1.6, 0.5, 0.05, 0, 0.52, 0.3, 'wood2', WD);
    for (const s of [-1, 1]) { d.box(0.42, 0.74, 0.66, s * 0.6, 0.4, 0, 'wood2', WD); for (const y of [0.2, 0.43, 0.65]) d.box(0.34, 0.17, 0.03, s * 0.6, y, 0.335, 'wood', WD).box(0.08, 0.025, 0.03, s * 0.6, y, 0.36, 'brass'); }
    d.box(0.36, 0.05, 0.27, -0.45, 0.86, 0.05, 'blue', PL, 0, 0.2).box(0.33, 0.05, 0.25, -0.45, 0.91, 0.05, 'ochre', PL, 0, -0.1).box(0.3, 0.06, 0.23, -0.44, 0.965, 0.05, 'green', PL, 0, 0.3);
    d.geo(new THREE.SphereGeometry(0.055, 10, 8), T(-0.44, 1.045, 0.06), 'leaf', PL, 0).box(0.32, 0.01, 0.22, 0.1, 0.842, 0.05, 'paper', PL, 0, 0.25).cyl(0.05, 0.045, 0.1, 0.55, 0.885, -0.1, 'oat');
  },
  globe(d, o) {
    const y = o.stand ? 1.05 : 0.36;
    if (o.stand) { d.cyl(0.03, 0.04, 0.72, 0, 0.36, 0, 'dark', WD); for (let i = 0; i < 3; i++) d.at(T(0, 0.04, 0, 0, (i * 2 * PI) / 3), b => b.box(0.05, 0.05, 0.34, 0, 0, 0.17, 'dark', WD)); } else d.cyl(0.13, 0.16, 0.04, 0, 0.02, 0, 'dark');
    const tilt = T(0, y, 0, 0.3, 0, 0.4);
    d.geo(new THREE.SphereGeometry(0.27, 22, 14), tilt, 'sea', PL, 0).geo(new THREE.TorusGeometry(0.31, 0.014, 6, 32, 3.6), T(0, y, 0, 0, 0, -1.4), 'brass', PL, 60);
    for (const [a, e, r] of [[0.6, 0.5, 0.13], [1.9, 0.1, 0.11], [1.2, -0.5, 0.09], [2.6, 0.6, 0.08], [4.4, 0.3, 0.14]] as const) d.geo(new THREE.SphereGeometry(0.274, 10, 8, a, r * 7, 1.35 - e, r * 6), tilt, 'land', PL, 0);
    d.geo(new THREE.TorusGeometry(0.272, 0.003, 3, 28), tilt.clone().multiply(T(0, 0, 0, PI / 2)), 'dark', PL, 0);
  },
  bookshelf(d, o) {
    const w = num(o, 'w', 1.5), h = num(o, 'h', 2.2), n = Math.round(h / 0.44);
    d.box(w, 0.05, 0.36, 0, h, 0.19, 'wood2', WD).box(w, 0.08, 0.36, 0, 0.04, 0.19, 'wood2', WD).box(w, h, 0.03, 0, h / 2, 0.015, 'dark', WD);
    for (const s of [-1, 1]) d.box(0.05, h, 0.36, (s * w) / 2, h / 2, 0.19, 'wood2', WD);
    for (let i = 0; i < n; i++) { const y = 0.1 + (i * (h - 0.12)) / n; if (i) d.box(w - 0.06, 0.035, 0.33, 0, y, 0.19, 'wood2', WD); books(d, -w / 2 + 0.05, w / 2 - d.rnd(0.08, 0.6), y + 0.02, 0.17, (h / n) * 0.72); }
    d.cyl(0.1, 0.07, 0.16, w * 0.3, h + 0.1, 0.19, 'copper');
    for (let i = 0; i < 9; i++) d.box(0.035, 0.34, 0.01, w * 0.3 + Math.cos(i) * 0.1, h + 0.31, 0.19 + Math.sin(i) * 0.1, 'leaf', PL, Math.sin(i) * 0.5, i, Math.cos(i) * -0.5);
  },
  coats(d) {
    d.box(1.9, 0.12, 0.05, 0, 1.78, 0.03, 'wood2', WD);
    for (let i = 0; i < 6; i++) d.box(0.03, 0.03, 0.12, -0.8 + i * 0.32, 1.77, 0.1, 'brass');
    const coat = (x: number, c: Paint, c2: Paint): void => { d.geo(new THREE.CylinderGeometry(0.09, 0.24, 0.86, 7, 1), T(x, 1.32, 0.16, 0, 0.3, 0.03), c, PL, 25).box(0.1, 0.62, 0.1, x - 0.19, 1.36, 0.16, c, PL, 0, 0, -0.16).box(0.1, 0.62, 0.1, x + 0.19, 1.36, 0.16, c, PL, 0, 0, 0.16).box(0.2, 0.1, 0.14, x, 1.74, 0.15, c2); };
    coat(-0.5, 'ochre', 'cream'); coat(0.46, 'blue', 'oat');
    d.box(0.36, 0.4, 0.16, -0.02, 1.44, 0.15, 'green', PL, 0, 0, 0.06).box(0.26, 0.17, 0.06, -0.02, 1.36, 0.25, 'leaf', PL, 0, 0, 0.06);
  },
  abacus(d) {
    for (const s of [-1, 1]) d.box(0.06, 1.5, 0.06, s * 0.6, 0.75, 0, 'wood2', WD).box(0.08, 0.06, 0.5, s * 0.6, 0.03, 0, 'wood2', WD);
    d.box(1.26, 0.06, 0.06, 0, 1.5, 0, 'wood2', WD).box(1.26, 0.06, 0.06, 0, 0.5, 0, 'wood2', WD);
    for (let i = 0; i < 5; i++) { const y = 0.66 + i * 0.17; d.cyl(0.006, 0.006, 1.16, 0, y, 0, 'iron', PL, 0, PI / 2, 5); let x = -0.52; for (let k = 0; k < 8; k++) { if (k === 3 + (i % 3)) x += 0.25; d.geo(new THREE.CylinderGeometry(0.052, 0.052, 0.07, 10), T(x, y, 0, 0, 0, PI / 2), (['ochre', 'blue', 'green', 'copper', 'plum'] as const)[i]!, PL, 50); x += 0.082; } }
  },
  papers(d, o) { const n = num(o, 'n', 10), w = num(o, 'w', 2), l = num(o, 'd', 6), r = d.rnd; for (let i = 0; i < n; i++) d.box(0.21, 0.004, 0.29, r(-w, w), 0.006 + i * 0.001, r(-l / 2, l / 2), 'paper', PL, 0, r(6)); },
  satchel(d) { d.box(0.42, 0.34, 0.14, 0, 0.17, 0, 'leather', WD).box(0.42, 0.2, 0.02, 0, 0.25, 0.08, 'copper', WD); for (const s of [-1, 1]) d.box(0.05, 0.08, 0.03, s * 0.12, 0.13, 0.09, 'brass'); },
  skirting(d, o) { const x = num(o, 'x', 3), a = num(o, 'z0', -5), b = num(o, 'z1', 5); for (const s of [-1, 1]) d.box(0.04, 0.16, b - a, s * (x - 0.02), 0.08, (a + b) / 2, 'wood2', WD); },
};

function books(d: Drawing, x0: number, x1: number, y: number, z: number, h: number): void {
  let x = x0;
  while (x < x1) { const w = d.rnd(0.035, 0.085), t = h * d.rnd(0.72, 1); d.box(w, t, 0.2, x + w / 2, y + t / 2, z, BOOKS[Math.floor(d.rnd(BOOKS.length))]!, PL, 0, 0, d.rnd() > 0.88 ? -0.12 : 0); x += w + 0.006; }
}
/** Props that are pictures; the view makes them. */
export const PICTURES = new Set(['map', 'clock']);
export function drawProp(d: Drawing, p: PropDef): void {
  const f = PROPS[p.p];
  if (!f) { if (!PICTURES.has(p.p)) throw new Error(`no prop ${p.p}`); return; }
  const seed = num(p.o ?? {}, 'seed', p.at[0] * 13 + p.at[2] * 7 + 50), own = new Drawing(seeded(seed));
  d.weight = 0.72;
  d.at(T(...p.at, p.rx ?? 0, p.ry ?? 0, 0, p.s ?? 1), b => { const r = b.rnd; Object.assign(b, { rnd: own.rnd }); f(b, p.o ?? {}); Object.assign(b, { rnd: r }); });
  d.weight = 1;
}

/** Things the laws act on: a heavy outline, a calm surface, and paper to write on. Drawn around the origin at size 1. */
export function drawBody(def: BodyDef): Drawing {
  const d = new Drawing(seeded(def.id.length * 31 + def.size[0] * 100)), [w, h, l] = def.size;
  d.weight = 1.7;
  const paper = (margin: number, faces: string[]): void => { for (const [f, n, a, z] of [['+z', [0, 0, 1], w, l], ['-z', [0, 0, -1], w, l], ['+x', [1, 0, 0], l, w], ['-x', [-1, 0, 0], l, w]] as const) if (faces.includes(f)) drawPaper(d, n.map(c => (c * z) / 2) as [number, number, number], [...n], [0, 1, 0], a - margin * 2, h - margin * 2); };
  const faces = def.writable === true ? ['+z', '-z', '+x', '-x'] : def.writable || [];
  switch (def.look) {
    case 'wardrobe': {
      d.box(w, h - 0.24, l - 0.06, 0, -0.02, -0.03, 'wood', WD).box(w, 0.12, l, 0, h / 2 - 0.06, 0, 'wood2', WD).box(w, 0.12, l, 0, -h / 2 + 0.06, 0, 'dark', WD);
      const z = l / 2 - 0.02;
      for (const s of [-1, 1]) { const x = (s * w) / 4; d.box(w / 2 - 0.05, h - 0.36, 0.03, x, 0, z - 0.012, 'wood', WD); d.geo(new THREE.SphereGeometry(0.035, 10, 8), T(s * 0.07, -0.42, z + 0.03), 'brass', PL, 0); }
      // One sheet of paper is pasted over both doors.
      drawPaper(d, [0, 0.25, z + 0.006], [0, 0, 1], [0, 1, 0], w - 0.3, 1.05);
      for (const s of [-1, 1]) d.box(w / 2 - 0.22, 0.42, 0.02, (s * w) / 4, -0.72, z + 0.01, 'wood2', WD);
      break;
    }
    default: {
      const s = 0.09 * Math.min(1, Math.min(w, h, l) / 0.8);
      d.box(w, h, l, 0, 0, 0, 'wood', WD);
      for (const x of [-1, 1]) for (const z of [-1, 1]) d.box(s, h + 0.004, s, x * (w / 2 - s / 2 + 0.002), 0, z * (l / 2 - s / 2 + 0.002), 'wood2', WD);
      paper(s + 0.04, faces);
    }
  }
  return d;
}
