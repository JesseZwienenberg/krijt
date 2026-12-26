import * as THREE from 'three';
import type { BodyDef, Dir, V3 } from '../contracts';
import { DIRS } from '../sim';
import { Drawing, KIND, T } from './draw';
import { seeded } from './noise';
import type { Paint } from './palette';
import { books } from './prop-kit';
import { drawPaper } from './room';

const { wood: WD, plain: PL } = KIND, PI = Math.PI;
const SIDES: Dir[] = ['+z', '-z', '+x', '-x'];
/** How high above a pan its chains meet, and where the rope of a pulley begins. */
export const PAN_CHAIN = 2.1;

/** Things the laws act on: a heavy outline, a calm surface, and paper to write on. Drawn around the origin at size 1. */
export function drawBody(def: BodyDef): Drawing {
  const d = new Drawing(seeded(def.id.length * 31 + def.size[0] * 100)), [w, h, l] = def.size;
  d.weight = 1.7;
  const faces: Dir[] = def.writable === true ? SIDES : def.writable || [];
  /** Paper on every face that takes chalk. `out` lifts it off, for faces with something on them. */
  const paper = (margin: number, out = 0, skip: Dir[] = [], on = faces): void => {
    for (const f of on) if (!skip.includes(f)) {
      const n = DIRS[f], flat = f[1] === 'y', a = f[1] === 'x' ? l : w, b = flat ? l : h;
      drawPaper(d, n.map((c, i) => c * (def.size[i]! / 2 + out)) as V3, n, flat ? [0, 0, -1] : [0, 1, 0], a - margin * 2, b - margin * 2);
    }
  };
  /** The top and the underside, where a lid or a foot sticks out. */
  const flat = faces.filter(f => f[1] === 'y');
  const posts = (s: number, c: Paint, y0 = -h / 2, y1 = h / 2): void => { for (const x of [-1, 1]) for (const z of [-1, 1]) d.box(s, y1 - y0, s, x * (w / 2 - s / 2), (y0 + y1) / 2, z * (l / 2 - s / 2), c, WD); };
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
    case 'table': {
      // The cloth hangs down on all sides, so that there is something to write on.
      const top = 0.05, low = -h / 2 + Math.min(0.16, h * 0.22);
      posts(0.08, 'wood2', -h / 2, low + 0.05);
      d.box(w, top, l, 0, h / 2 - top / 2, 0, 'wood', WD).box(w - 0.02, h / 2 - top - low, l - 0.02, 0, (h / 2 - top + low) / 2, 0, 'cream', KIND.chalk);
      const H = h / 2 - top - low, y = (h / 2 - top + low) / 2;
      for (const f of faces) if (f[1] !== 'y') drawPaper(d, DIRS[f].map((c, i) => (i === 1 ? y : c * (def.size[i]! / 2 - 0.01))) as V3, DIRS[f], [0, 1, 0], (f[1] === 'x' ? l : w) - 0.1, H - 0.08);
      paper(0.08, 0.002, [], flat);
      break;
    }
    case 'trunk': {
      const lid = Math.min(0.24, h * 0.34), base = h - lid;
      d.box(w - 0.02, base, l - 0.02, 0, -h / 2 + base / 2, 0, 'leather', WD);
      // A lid in three flat planes: round enough for a pen.
      const s = new THREE.Shape([[-l / 2, 0], [l / 2, 0], [l / 2, lid * 0.55], [l / 4, lid], [-l / 4, lid], [-l / 2, lid * 0.55]].map(([x, y]) => new THREE.Vector2(x, y)));
      d.geo(new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }), T(-w / 2, h / 2 - lid, 0, 0, PI / 2), 'copper', WD);
      for (const x of [-1, 1]) {
        d.box(0.07, base, l + 0.004, x * w * 0.36, -h / 2 + base / 2, 0, 'dark', WD);
        for (const z of [-1, 1]) for (const y of [-h / 2 + 0.05, h / 2 - lid - 0.05]) d.box(0.1, 0.1, 0.1, x * (w / 2 - 0.045), y, z * (l / 2 - 0.045), 'brass');
      }
      for (const f of faces) if (f[1] !== 'y') drawPaper(d, DIRS[f].map((c, i) => (i === 1 ? -lid / 2 : c * (def.size[i]! / 2 + 0.004))) as V3, DIRS[f], [0, 1, 0], (f[1] === 'x' ? l - 0.16 : w * 0.72 - 0.16), base - 0.12);
      d.box(0.12, 0.13, 0.03, 0, h / 2 - lid - 0.02, l / 2 + 0.012, 'brass');
      break;
    }
    case 'bench': {
      const t = Math.min(0.07, h * 0.2);
      d.box(w, t, l, 0, h / 2 - t / 2, 0, 'wood', WD).box(w - 0.06, h - t, l - 0.06, 0, -t / 2, 0, 'wood2', WD);
      for (const f of faces) if (f[1] !== 'y') drawPaper(d, DIRS[f].map((c, i) => (i === 1 ? -t / 2 : c * (def.size[i]! / 2 - 0.028))) as V3, DIRS[f], [0, 1, 0], (f[1] === 'x' ? l : w) - 0.16, h - t - 0.06);
      paper(0.1, 0.002, [], flat);
      break;
    }
    case 'cabinet': {
      const t = 0.05, z = l / 2;
      d.box(w, t, l, 0, h / 2 - t / 2, 0, 'wood2', WD).box(w - 0.04, h - t - 0.07, l - 0.04, 0, 0.01, 0, 'wood', WD).box(w, 0.06, l, 0, -h / 2 + 0.03, 0, 'dark', WD);
      paper(0.13, -0.017, ['+z', ...flat]); paper(0.1, 0.002, [], flat);
      for (const s of [-1, 1]) { d.box(w / 2 - 0.05, h - 0.18, 0.02, (s * w) / 4, 0, z - 0.012, 'wood', WD); if (!faces.includes('+z')) d.box(w / 2 - 0.2, h - 0.36, 0.012, (s * w) / 4, 0, z, 'wood2', WD); }
      if (faces.includes('+z')) drawPaper(d, [0, 0.02, z + 0.002], [0, 0, 1], [0, 1, 0], w - 0.24, h - 0.3);
      for (const s of [-1, 1]) d.geo(new THREE.SphereGeometry(0.022, 8, 6), T(s * 0.04, h / 2 - 0.13, z + 0.012), 'brass', PL, 0);
      break;
    }
    case 'bookcase': {
      const n = Math.max(2, Math.round(h / 0.4)), t = 0.045;
      d.box(w, h, 0.03, 0, 0, -l / 2 + 0.015, 'dark', WD).box(w, t, l, 0, h / 2 - t / 2, 0, 'wood2', WD).box(w, 0.07, l, 0, -h / 2 + 0.035, 0, 'wood2', WD);
      for (const s of [-1, 1]) d.box(t, h, l, s * (w / 2 - t / 2), 0, 0, 'wood2', WD);
      for (let i = 0; i < n; i++) { const y = -h / 2 + 0.07 + (i * (h - 0.12)) / n; if (i) d.box(w - t * 2, 0.03, l - 0.03, 0, y, 0.01, 'wood2', WD); d.weight = 0.8; books(d, -w / 2 + 0.06, w / 2 - d.rnd(0.06, 0.35), y + 0.015, l / 2 - 0.14, (h / n) * 0.74); d.weight = 1.7; }
      paper(0.1, 0.002, ['+z']);
      // A sheet pinned over the books.
      if (faces.includes('+z')) drawPaper(d, [0, 0, l / 2 + 0.004], [0, 0, 1], [0, 1, 0], w - 0.3, Math.min(0.75, h - 0.3));
      break;
    }
    case 'pan': {
      d.box(w, h, l, 0, 0, 0, 'brass');
      for (const s of [-1, 1]) d.box(w, 0.05, 0.03, 0, h / 2 + 0.02, s * (l / 2 - 0.015), 'copper').box(0.03, 0.05, l, s * (w / 2 - 0.015), h / 2 + 0.02, 0, 'copper');
      d.weight = 1.3;
      const top = h / 2 + PAN_CHAIN;
      for (const x of [-1, 1]) for (const z of [-1, 1]) { const a: V3 = [x * (w / 2 - 0.03), h / 2, z * (l / 2 - 0.03)]; d.line(...a, x * 0.04, top, z * 0.04); d.geo(new THREE.SphereGeometry(0.03, 8, 6), T(...a), 'iron', PL, 0); }
      d.geo(new THREE.TorusGeometry(0.06, 0.016, 6, 14), T(0, top + 0.03, 0), 'iron', PL, 0);
      break;
    }
    case 'platform': {
      const n = Math.max(3, Math.round(w / 0.24));
      for (let i = 0; i < n; i++) d.box(w / n - 0.012, h * 0.5, l - 0.06, -w / 2 + ((i + 0.5) * w) / n, h * 0.25 - 0.001, 0, i % 2 ? 'wood' : 'wood2', WD);
      for (const s of [-1, 1]) d.box(w, h, 0.05, 0, 0, s * (l / 2 - 0.025), 'iron').box(0.05, h, l - 0.1, s * (w / 2 - 0.025), 0, 0, 'iron');
      if (h > 0.25) paper(0.04, 0.003); else paper(0.22, 0.003, [], flat);
      break;
    }
    case 'stack': {
      // Crates in rows, tied together with rope.
      const n = def.size.map(c => Math.max(1, Math.round(c / 0.8))) as V3, s = def.size.map((c, i) => c / n[i]!) as V3;
      for (let x = 0; x < n[0]; x++) for (let y = 0; y < n[1]; y++) for (let z = 0; z < n[2]; z++) crate(d, s, [(x + 0.5) * s[0] - w / 2, (y + 0.5) * s[1] - h / 2, (z + 0.5) * s[2] - l / 2]);
      for (const y of [-0.27, 0.27]) d.box(w + 0.05, 0.05, l + 0.05, 0, y * h, 0, 'oat');
      d.box(0.05, h + 0.05, l + 0.05, 0, 0, 0, 'oat');
      if (faces.length) for (const f of faces) if (f[1] !== 'y') drawPaper(d, DIRS[f].map((c, i) => c * (def.size[i]! / 2 + 0.028)) as V3, DIRS[f], [0, 1, 0], Math.min(1.1, (f[1] === 'x' ? l : w) - 0.2), Math.min(0.9, h - 0.2));
      break;
    }
    case 'cage': {
      const inner = drawBody({ ...def, look: 'trunk', size: [w * 0.72, h * 0.6, l * 0.72], writable: false });
      d.take(inner, T(0, -h * 0.17, 0));
      for (const y of [-1, 1]) for (const s of [-1, 1]) d.box(w, 0.045, 0.045, 0, y * (h / 2 - 0.023), s * (l / 2 - 0.023), 'iron').box(0.045, 0.045, l, s * (w / 2 - 0.023), y * (h / 2 - 0.023), 0, 'iron');
      posts(0.045, 'iron');
      d.weight = 1;
      const bars = (len: number, at: (t: number, s: number) => V3): void => { const n = Math.max(2, Math.round(len / 0.17)); for (let i = 1; i < n; i++) for (const s of [-1, 1]) d.box(0.022, h - 0.08, 0.022, ...at(-len / 2 + (i * len) / n, s), 'iron'); };
      bars(w, (t, s) => [t, 0, s * (l / 2 - 0.023)]); bars(l, (t, s) => [s * (w / 2 - 0.023), 0, t]);
      d.weight = 1.7;
      // Slates hang on the bars.
      for (const f of faces) if (f[1] !== 'y') { const n = DIRS[f], c = n.map((k, i) => (k * def.size[i]!) / 2) as V3, a = Math.min(1.1, (f[1] === 'x' ? l : w) - 0.16), b = Math.min(0.9, h - 0.2); d.box(f[1] === 'x' ? 0.02 : a + 0.06, b + 0.06, f[1] === 'x' ? a + 0.06 : 0.02, ...c, 'wood2', WD); drawPaper(d, c.map((q, i) => q + n[i]! * 0.01) as V3, n, [0, 1, 0], a, b); }
      break;
    }
    case 'endwall': {
      // The wall goes around an opening, and there is light in it. Both sides look the same.
      const a = Math.min(1.2, w - 0.6), b = Math.min(2.25, h - 0.4), s = (w - a) / 2, y = -h / 2;
      d.weight = 1;
      for (const x of [-1, 1]) d.box(s, h, l, x * (a / 2 + s / 2), 0, 0, 'wall', KIND.tiled, 0, 0, 0, false);
      d.box(a, h - b, l, 0, b / 2, 0, 'wall', KIND.tiled, 0, 0, 0, false).box(a, b, Math.min(0.02, l * 0.3), 0, y + b / 2, 0, 'lamp', KIND.light, 0, 0, 0, false);
      for (const z of [-1, 1]) { const f = z * (l / 2 + 0.01); for (const x of [-1, 1]) { d.box(0.13, b + 0.05, 0.1, x * (a / 2 + 0.05), y + b / 2, f, 'cream', WD); d.line((x * w) / 2, y, f, (x * w) / 2, h / 2, f); } d.box(a + 0.4, 0.15, 0.13, 0, y + b + 0.1, f, 'cream', WD); d.line(-w / 2, y, f, -a / 2 - 0.12, y, f); d.line(a / 2 + 0.12, y, f, w / 2, y, f); d.line(-w / 2, h / 2, f, w / 2, h / 2, f); }
      break;
    }
    default: crate(d, def.size, [0, 0, 0]); paper(0.09 * Math.min(1, Math.min(w, h, l) / 0.8) + 0.04);
  }
  return d;
}

function crate(d: Drawing, [w, h, l]: V3, at: V3): void {
  const s = 0.09 * Math.min(1, Math.min(w, h, l) / 0.8);
  d.at(T(...at), b => {
    b.box(w, h, l, 0, 0, 0, 'wood', WD);
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(s, h + 0.004, s, x * (w / 2 - s / 2 + 0.002), 0, z * (l / 2 - s / 2 + 0.002), 'wood2', WD);
  });
}
