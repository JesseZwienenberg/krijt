import * as THREE from 'three';
import { NOTES } from '../content/story';
import { seeded } from './noise';

/** Pictures drawn once on a canvas: boards, maps, the clock, the cat. */
export const canvas = (w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!]; };
export const texture = (c: HTMLCanvasElement): THREE.CanvasTexture => { const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t; };
export const FONT = (s: number): string => `700 ${s}px Caveat, cursive`;

function rough(g: CanvasRenderingContext2D, w: number, h: number, amt: number): void {
  const d = g.getImageData(0, 0, w, h), a = d.data, r = seeded(3);
  for (let i = 3; i < a.length; i += 4) if (a[i]) { const q = r(); a[i]! *= q < amt ? 0.25 + q : 1; }
  g.putImageData(d, 0, 0);
}

/** `write` from 0 to 1 shows the text up to that point, for the invisible hand. */
export function boardPicture(size: [number, number], lines: string[], write = 1, rows = lines.length): HTMLCanvasElement {
  const w = 1024, h = Math.round((w * size[1]) / size[0]), [c, g] = canvas(w, h), r = seeded(9);
  g.fillStyle = '#23453f'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) { g.save(); g.translate(r(w), r(h)); g.rotate(r(-0.4, 0.4)); g.fillStyle = `rgba(225,240,230,${r(0.01, 0.035)})`; g.beginPath(); g.ellipse(0, 0, r(60, 300), r(12, 60), 0, 0, 7); g.fill(); g.restore(); }
  const [t, k] = canvas(w, h);
  k.fillStyle = '#f5f4e6'; k.textBaseline = 'middle'; k.textAlign = 'left';
  const total = lines.reduce((n, l) => n + l.length, 0);
  let left = Math.ceil(total * write), s = Math.min(170, (h * 0.8) / rows);
  k.font = FONT(s);
  const wide = Math.max(1, ...lines.map(l => k.measureText(l).width));
  if (wide > w * 0.86) { s *= (w * 0.86) / wide; k.font = FONT(s); }
  lines.forEach((l, i) => { k.save(); k.translate(w * 0.075, h / 2 + (i - (rows - 1) / 2) * s * 1.12); k.rotate(-0.012 + (i % 2) * 0.02); k.fillText(l.slice(0, Math.max(0, left)), 0, 0); k.restore(); left -= l.length; });
  rough(k, w, h, 0.3); g.drawImage(t, 0, 0);
  return c;
}

export function mapPicture(): HTMLCanvasElement {
  const [c, g] = canvas(512, 680); g.fillStyle = '#d8c79a'; g.fillRect(0, 0, 512, 680); g.fillStyle = '#7fb0b5'; g.fillRect(26, 26, 460, 580);
  const blob = (x: number, y: number, r: number, col: string): void => { g.fillStyle = col; g.beginPath(); for (let i = 0; i <= 26; i++) { const a = (i / 26) * 6.283, q = r * (0.65 + 0.5 * Math.abs(Math.sin(i * 2.7 + x))), X = x + Math.cos(a) * q, Y = y + Math.sin(a) * q * 1.15; if (i) g.lineTo(X, Y); else g.moveTo(X, Y); } g.fill(); g.strokeStyle = '#4b3b30'; g.lineWidth = 4; g.stroke(); };
  blob(180, 200, 120, '#d9a55a'); blob(350, 380, 130, '#93a95c'); blob(150, 470, 90, '#b59a78'); blob(390, 140, 60, '#e2c46c');
  g.strokeStyle = 'rgba(60,50,50,.35)'; g.lineWidth = 2;
  for (let i = 1; i < 8; i++) { g.beginPath(); g.moveTo(26 + i * 57, 26); g.lineTo(26 + i * 57, 606); g.moveTo(26, 26 + i * 72); g.lineTo(486, 26 + i * 72); g.stroke(); }
  g.fillStyle = '#4b3b30'; g.font = FONT(56); g.textAlign = 'center'; g.fillText('Here ≠ There', 256, 662);
  return c;
}

export function clockPicture(): HTMLCanvasElement {
  const [c, g] = canvas(256, 256); g.clearRect(0, 0, 256, 256); g.fillStyle = '#6b4c35'; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill(); g.fillStyle = '#f7efda'; g.beginPath(); g.arc(128, 128, 108, 0, 7); g.fill();
  g.strokeStyle = '#2b2430'; g.lineCap = 'round';
  for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; g.lineWidth = i % 3 ? 5 : 11; g.beginPath(); g.moveTo(128 + Math.cos(a) * 82, 128 + Math.sin(a) * 82); g.lineTo(128 + Math.cos(a) * 97, 128 + Math.sin(a) * 97); g.stroke(); }
  g.lineWidth = 11; g.beginPath(); g.moveTo(128, 128); g.lineTo(88, 92); g.stroke(); g.lineWidth = 7; g.beginPath(); g.moveTo(128, 128); g.lineTo(148, 54); g.stroke();
  return c;
}

export function platePicture(text: string, arrow: 'down' | 'none'): HTMLCanvasElement {
  const [c, g] = canvas(512, 160); g.fillStyle = '#fbf4e2'; g.fillRect(0, 0, 512, 160); g.strokeStyle = '#1b1823'; g.lineWidth = 5; g.strokeRect(12, 11, 488, 138); g.lineWidth = 2; g.strokeRect(22, 20, 468, 120);
  g.fillStyle = '#1b1823'; g.font = FONT(100); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, arrow === 'none' ? 256 : 215, 80);
  if (arrow === 'down') { g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(432, 42); g.lineTo(434, 116); g.moveTo(408, 90); g.lineTo(434, 118); g.lineTo(460, 88); g.stroke(); }
  return c;
}

/** Pencil marks on the last door frame: names and years, and how tall they were. */
export function heightsPicture(): HTMLCanvasElement {
  const [c, g] = canvas(256, 1024); g.fillStyle = '#f3e7cf'; g.fillRect(0, 0, 256, 1024); g.strokeStyle = g.fillStyle = '#4a4550'; g.font = FONT(46);
  for (const [y, t] of [[900, 'Lemma'], [640, 'J. 1958'], [560, 'J. 1959'], [505, 'A.'], [430, 'J. 1961'], [300, 'Kwast'], [215, 'you?']] as const) { g.lineWidth = 4; g.beginPath(); g.moveTo(14, y); g.lineTo(96, y - 3); g.stroke(); g.fillText(t, 104, y + 12); }
  return c;
}

export function catPicture(blink = false): HTMLCanvasElement {
  const [c, g] = canvas(512, 512), fur = '#26202f', p = (s: string): void => g.fill(new Path2D(s));
  g.fillStyle = fur;
  p('M190 500C150 430 150 330 200 270C170 240 165 200 172 165L166 92L212 128C230 120 262 120 280 128L326 92L320 165C328 205 318 240 296 268C350 330 356 430 330 500Z');
  g.strokeStyle = fur; g.lineWidth = 34; g.lineCap = 'round'; g.beginPath(); g.moveTo(325, 480); g.bezierCurveTo(430, 500, 460, 400, 415, 350); g.bezierCurveTo(395, 322, 430, 292, 452, 308); g.stroke();
  g.fillStyle = '#453d56'; p('M215 300C196 360 200 440 214 492L250 492C236 430 232 350 215 300Z'); g.fillStyle = '#8a7a86'; p('M180 116L184 152L205 134Z'); p('M312 116L308 152L287 134Z');
  if (blink) { g.strokeStyle = '#ffd75e'; g.lineWidth = 5; for (const x of [218, 276]) { g.beginPath(); g.moveTo(x - 17, 196); g.quadraticCurveTo(x, 206, x + 17, 196); g.stroke(); } }
  else { g.fillStyle = '#ffd75e'; g.beginPath(); g.ellipse(218, 196, 19, 22, 0, 0, 7); g.ellipse(276, 196, 19, 22, 0, 0, 7); g.fill(); g.fillStyle = '#1a1424'; g.beginPath(); g.ellipse(221, 196, 6, 18, 0, 0, 7); g.ellipse(273, 196, 6, 18, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(212, 188, 5, 0, 7); g.arc(270, 188, 5, 0, 7); g.fill(); }
  g.fillStyle = '#9c8a92'; p('M240 222L254 222L247 231Z'); g.strokeStyle = '#8d7ea6'; g.lineWidth = 3;
  for (const s of [-1, 1]) for (const a of [-8, 4, 16]) { g.beginPath(); g.moveTo(247 + s * 26, 228 + a * 0.3); g.lineTo(247 + s * 86, 222 + a); g.stroke(); }
  return c;
}

/** Lemma on her feet: 4 steps wide, and from the side, from behind and from the front. */
export function catSteps(): HTMLCanvasElement {
  const [c, g] = canvas(1024, 768), fur = '#26202f', light = '#453d56', far = '#1d1826'; g.lineCap = g.lineJoin = 'round';
  const line = (col: string, w: number, ...p: number[]): void => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(p[0]!, p[1]!); if (p.length === 6) g.quadraticCurveTo(p[2]!, p[3]!, p[4]!, p[5]!); else g.bezierCurveTo(p[2]!, p[3]!, p[4]!, p[5]!, p[6]!, p[7]!); g.stroke(); };
  const oval = (col: string, x: number, y: number, a: number, b: number, t = 0): void => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, a, b, t, 0, 7); g.fill(); }, tri = (col: string, ...p: number[]): void => { g.fillStyle = col; g.beginPath(); for (let i = 0; i < 6; i += 2) g.lineTo(p[i]!, p[i + 1]!); g.fill(); };
  for (let k = 0; k < 4; k++) {
    const t = (k / 4) * 6.2832, up = Math.abs(Math.sin(t)) * 3, cell = (row: number, f: () => void): void => { g.save(); g.translate(k * 256, row * 256); f(); g.restore(); };
    cell(0, () => {
      const leg = (col: string, x: number, a: number, back: number): void => { const s = Math.sin(a) * 23, l = Math.max(0, Math.cos(a)) * 13; line(col, 15, x, 168, x + s * 0.35 + back, 206, x + s, 243 - l); line(col, 12, x + s, 244 - l, x + s + 4, 246 - l, x + s + 9, 246 - l); };
      leg(far, 88, t + 3.14, -9); leg(far, 164, t, 5); line(fur, 13, 72, 144, 24, 130, 34, 70, 20 + Math.sin(t) * 6, 44);
      oval(fur, 126, 152 - up, 66, 31, -0.04); oval(fur, 82, 156 - up, 29, 32); oval(fur, 168, 148 - up, 27, 30); line(light, 9, 90, 134 - up, 126, 124 - up, 158, 130 - up);
      leg(fur, 80, t, -9); leg(fur, 172, t + 3.14, 5);
      oval(fur, 199, 112 - up, 29, 26); tri(fur, 178, 100 - up, 180, 66 - up, 201, 88 - up); tri(fur, 200, 90 - up, 217, 66 - up, 222, 102 - up); tri('#8a7a86', 183, 94 - up, 184, 76 - up, 195, 89 - up); oval(fur, 222, 120 - up, 11, 9); oval('#ffd75e', 211, 108 - up, 6, 7.5); oval('#1a1424', 213, 108 - up, 2, 6); oval('#9c8a92', 231, 117 - up, 3, 2.5);
    });
    const feet = (col: string, y: number, w: number, a: number): void => { for (const q of [-1, 1]) { const l = Math.max(0, Math.sin(a + (q > 0 ? 3.1416 : 0))) * 14; line(col, 19, 128 + q * w, y, 128 + q * (w + 3), 210, 128 + q * (w - 2), 240 - l); } }, sway = Math.sin(t) * 5;
    cell(1, () => {
      feet(far, 170, 17, t + 3.14); oval(fur, 128 - sway * 0.6, 104 - up, 27, 25); for (const q of [-1, 1]) tri(fur, 128 - sway * 0.6 + q * 26, 98 - up, 128 - sway * 0.6 + q * 21, 62 - up, 128 - sway * 0.6 + q * 5, 84 - up);
      oval(fur, 128 + sway, 164 - up, 41, 44); feet(fur, 180, 25, t); line(light, 9, 118 + sway, 136 - up, 108 + sway, 152 - up, 112 + sway, 172 - up); line(far, 19, 128 + sway, 146 - up, 128 + sway, 100, 150 + sway * 2, 74, 134 + sway * 3, 28); line(fur, 13, 128 + sway, 146 - up, 128 + sway, 100, 150 + sway * 2, 74, 134 + sway * 3, 28);
    });
    cell(2, () => {
      line(fur, 13, 150, 150, 182, 110, 158, 84, 176 + sway * 2, 46); feet(far, 176, 26, t + 3.14); oval(fur, 128 + sway, 166 - up, 38, 40); feet(fur, 180, 15, t); line(light, 8, 118, 164 - up, 114, 184, 117, 204);
      const x = 128 - sway * 0.5, y = 116 - up; oval(fur, x, y, 38, 32); for (const q of [-1, 1]) { tri(fur, x + q * 37, y - 6, x + q * 32, y - 54, x + q * 7, y - 24); tri('#8a7a86', x + q * 30, y - 20, x + q * 28, y - 40, x + q * 16, y - 26); oval('#ffd75e', x + q * 15, y - 1, 10, 11); oval('#1a1424', x + q * 14, y - 1, 3.2, 9.5); oval('#ffffff', x + q * 15 - 4, y - 5, 2.4, 2.4); for (const a of [-3, 4]) line('#8d7ea6', 2, x + q * 14, y + 15, x + q * 28, y + 13 + a, x + q * 48, y + 12 + a * 2); }
      tri('#9c8a92', x - 5, y + 11, x + 5, y + 11, x, y + 16);
    });
  }
  return c;
}

/** The headmasters look away. */
export function portraitPicture(): HTMLCanvasElement {
  const [c, g] = canvas(384, 512), r = seeded(21); g.fillStyle = '#8f8a6a'; g.fillRect(0, 0, 384, 512);
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(60,55,40,${r(0.02, 0.08)})`; g.beginPath(); g.ellipse(r(384), r(512), r(30, 120), r(20, 60), r(3), 0, 7); g.fill(); }
  const p = (s: string, f: string): void => { g.fillStyle = f; g.fill(new Path2D(s)); };
  p('M40 512C50 390 110 350 192 345C274 350 334 390 344 512Z', '#2e4a57'); p('M160 352L192 420L224 352Z', '#f3e7cf');
  p('M130 210C125 120 255 110 258 205C262 290 235 345 192 345C150 345 133 290 130 210Z', '#d9b88c'); p('M120 215C105 90 270 70 268 200C240 150 190 170 150 150C140 180 135 190 120 215Z', '#6b4c35');
  g.strokeStyle = '#1b1823'; g.lineWidth = 5; g.lineCap = 'round'; for (const x of [168, 222]) { g.beginPath(); g.moveTo(x - 16, 222); g.quadraticCurveTo(x, 234, x + 16, 222); g.stroke(); } g.beginPath(); g.moveTo(200, 228); g.lineTo(208, 266); g.lineTo(194, 270); g.moveTo(172, 302); g.quadraticCurveTo(194, 296, 216, 304); g.stroke();
  return c;
}

/** Mr. Kwast, as far as anybody has seen him. */
export function kwastPicture(): HTMLCanvasElement {
  const [c, g] = canvas(384, 768), p = (s: string): void => g.fill(new Path2D(s)); g.fillStyle = '#1b1823'; g.filter = 'blur(3px)';
  // Thin, a little bent, with hair that has not been combed and a coat that is too long.
  p('M152 132C150 92 170 74 196 74C226 74 240 96 238 130C244 138 244 148 236 152C232 176 218 192 196 192C172 192 156 168 152 132Z'); p('M148 122C136 100 146 78 162 76C160 60 184 52 196 62C214 46 238 58 236 74C254 80 254 104 242 120C230 98 170 92 148 122Z'); p('M178 180L216 180L220 226L172 226Z');
  p('M124 262C130 226 166 214 196 214C230 214 262 224 268 258C276 340 268 420 284 610C250 626 226 622 204 614L192 614C168 624 142 624 118 608C122 440 114 340 124 262Z'); p('M146 604L184 604L180 742L190 756L134 756L146 738Z'); p('M208 604L250 604L246 738L262 756L206 756L212 742Z');
  // One arm is raised, with something small and thin in the hand.
  p('M254 238C292 232 312 200 322 150L342 156C338 226 308 286 262 304Z'); p('M318 154C314 132 324 118 336 120C350 122 350 142 342 160Z'); p('M336 130L354 92L360 95L345 136Z'); p('M130 250C104 300 96 380 104 450C106 470 122 468 124 450C124 400 130 350 146 312Z');
  g.filter = 'none'; return c;
}
export function blotPicture(seed: number): HTMLCanvasElement {
  const [c, g] = canvas(512, 512), r = seeded(seed + 3), blob = (x: number, y: number, q: number): void => { g.beginPath(); for (let i = 0; i <= 40; i++) { const a = (i / 40) * 6.2832, k = q * (0.82 + 0.1 * Math.sin(a * 3 + seed) + 0.08 * Math.sin(a * 7 + seed * 2)); g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); } g.fill(); };
  g.fillStyle = '#1b1823'; blob(256, 256, 150);
  for (let i = 0; i < 26; i++) { const a = r(6.28), d = r(130, 245), q = r(3, 17) * (1.3 - d / 260); blob(256 + Math.cos(a) * d, 256 + Math.sin(a) * d, Math.max(2, q)); if (r() > 0.6) { g.lineWidth = r(3, 9); g.strokeStyle = '#1b1823'; g.beginPath(); g.moveTo(256 + Math.cos(a) * 120, 256 + Math.sin(a) * 120); g.lineTo(256 + Math.cos(a) * d, 256 + Math.sin(a) * d); g.stroke(); } }
  return c;
}

interface Picture { size(o: Record<string, unknown>): [number, number]; draw(o: Record<string, unknown>): HTMLCanvasElement; cut?: boolean; lift?: number }
const opt = (o: Record<string, unknown>, k: string, d: number): number => (typeof o[k] === 'number' ? (o[k] as number) : d);
/** Props that are pictures; the view makes them. `lift` is the height of their middle above the place of the prop. */
export const PICTURES: Record<string, Picture> = {
  map: { size: () => [0.95, 1.26], draw: mapPicture },
  clock: { size: () => [0.5, 0.5], draw: clockPicture, cut: true },
  portrait: { size: () => [0.82, 1.1], draw: portraitPicture, lift: 2.2 },
};
/** Ink on whatever is behind it. */
export const DECALS: Record<string, Picture & { strength: number }> = {
  kwast: { size: o => [opt(o, 'h', 2) / 2, opt(o, 'h', 2)], draw: kwastPicture, strength: 0.42 },
  blot: { size: o => [opt(o, 'r', 0.5) * 2, opt(o, 'r', 0.5) * 2], draw: o => blotPicture(opt(o, 'seed', 1)), strength: 1 },
};
/** What you see through a doorway you are about to leave by: the corridor, the hall, or a classroom with its own tiles. */
export function beyondPicture(what: 'corridor' | 'class' = 'corridor', tiles: readonly string[] = ['#408780', '#5ca897']): HTMLCanvasElement {
  const [c, g] = canvas(512, 1024), r = seeded(5), X = 276, Y = 500, ink = '#1b1823';
  const at = (x: number, y: number, k: number): [number, number] => [X + (x - X) * k, Y + (y - Y) * k], fill = (col: string, ...p: [number, number][]): void => { g.fillStyle = col; g.beginPath(); for (const [x, y] of p) g.lineTo(x, y); g.fill(); };
  const pen = (w: number, ...p: [number, number][]): void => { g.strokeStyle = ink; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); for (const [x, y] of p) g.lineTo(x + r(-1.5, 1.5), y + r(-1.5, 1.5)); g.stroke(); };
  const L = -330, R = 860, T = -120, B = 1090, D = 700, k = 0.16, quad = (a: [number, number], b: [number, number], n: number, f: number): [number, number][] => [at(...a, n), at(...b, n), at(...b, f), at(...a, f)];
  fill('#e9ddc6', [0, 0], [512, 0], [512, 1024], [0, 1024]); fill('#dccfb8', ...quad([L, T], [R, T], 1, k)); fill('#c98a50', ...quad([L, B], [R, B], 1, k));
  for (const x of [L, R]) { fill(x === L ? '#efe3c6' : '#e2d3b2', ...quad([x, T], [x, D], 1, k)); fill(tiles[x === L ? 1 : 0]!, ...quad([x, D], [x, B], 1, k)); fill('#94683f', ...quad([x, D - 30], [x, D], 1, k)); for (let i = 1; i < 6; i++) pen(1.6, at(x, D + ((B - D) * i) / 6, 1), at(x, D + ((B - D) * i) / 6, k)); }
  for (let i = 1; i < 9; i++) pen(1.6, at(L + ((R - L) * i) / 9, B, 1), at(L + ((R - L) * i) / 9, B, k));
  for (let z = 1; z > k; z *= 0.84) { pen(1.4, at(L, B, z), at(R, B, z)); for (const x of [L, R]) pen(1.4, at(x, D, z), at(x, B, z)); }
  // A window on the left lets the day in; on the right are more doors.
  for (const z of [0.62, 0.34]) { fill('#eef5f4', ...quad([L, 60], [L, D - 90], z, z * 0.72)); pen(3, ...quad([L, 60], [L, D - 90], z, z * 0.72), at(L, 60, z)); pen(2, at(L, 330, z), at(L, 330, z * 0.72)); fill('rgba(255,241,190,.55)', at(L + 160, B, z), at(R - 420, B, z * 0.9), at(R - 420, B, z * 0.66), at(L + 160, B, z * 0.72)); }
  if (what === 'class') for (const z of [0.7, 0.4]) { fill('#eef5f4', ...quad([R, 60], [R, D - 90], z, z * 0.72)); pen(3, ...quad([R, 60], [R, D - 90], z, z * 0.72), at(R, 60, z)); }
  else for (const z of [0.7, 0.42, 0.27]) { fill('#fbf4e2', ...quad([R, 250], [R, B], z, z * 0.76)); fill('#59814b', ...quad([R, 290], [R, B], z * 0.975, z * 0.785)); pen(3, ...quad([R, 250], [R, B], z, z * 0.76)); pen(2, ...quad([R, 290], [R, B], z * 0.975, z * 0.785)); }
  const e = quad([L, T], [R, B], k, k), [x0, y0] = e[0]!, [x1, y1] = e[1]!; fill('#f3ead2', [x0, y0], [x1, y0], [x1, y1], [x0, y1]); fill(tiles[1]!, [x0, at(0, D, k)[1]], [x1, at(0, D, k)[1]], [x1, y1], [x0, y1]); if (what === 'corridor') { fill('#6d6a78', [X - 26, Y + 14], [X + 26, Y + 14], [X + 26, y1], [X - 26, y1]); pen(2.5, [X - 26, y1], [X - 26, Y + 14], [X + 26, Y + 14], [X + 26, y1]); } else { const b: [number, number][] = [[X - 62, Y - 42], [X + 62, Y - 42], [X + 62, Y + 22], [X - 62, Y + 22]]; fill('#23453f', ...b); pen(3, ...b, b[0]!); } pen(3, [x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]);
  for (const [x, y] of [[L, T], [R, T], [L, B], [R, B]] as const) pen(3.5, at(x, y, 1), at(x, y, k)); for (const y of [D - 30, D]) for (const x of [L, R]) pen(2, at(x, y, 1), at(x, y, k));
  for (const z of [0.55, 0.32]) { const [x, y] = at(X, T, z), h = 150 * z; pen(2.5, [x, y], [x, y + h]); g.fillStyle = '#47556b'; g.beginPath(); g.ellipse(x, y + h, 60 * z, 34 * z, 0, 3.14, 6.28); g.fill(); g.fillStyle = '#fff1c9'; g.beginPath(); g.arc(x, y + h + 12 * z, 34 * z, 0, 3.14); g.fill(); }
  if (what === 'class') for (const z of [0.24, 0.34, 0.52, 0.86]) for (const x of [-60, 560]) { const w = 230, h = 760, p = (dx: number, y: number, k: number): [number, number] => at(x + dx, y, k), n = z * 0.84; fill('#a9743f', p(-w / 2, h, z), p(w / 2, h, z), p(w / 2, h + 70, z), p(-w / 2, h + 70, z)); fill('#c98a4e', p(-w / 2, h, z), p(w / 2, h, z), p(w / 2, h, n), p(-w / 2, h, n)); pen(3 * z + 1, p(-w / 2, h, z), p(w / 2, h, z), p(w / 2, h, n), p(-w / 2, h, n), p(-w / 2, h, z), p(-w / 2, h + 70, z), p(w / 2, h + 70, z), p(w / 2, h, z)); for (const q of [-1, 1]) pen(5 * z + 1, p((q * w) / 2.2, h + 70, z), p((q * w) / 2.2, B - 10, z)); }
  // Further away it gets darker, so that the picture has a depth.
  const dim = g.createRadialGradient(X, Y + 60, 20, X, Y + 60, 460); dim.addColorStop(0, 'rgba(46,42,70,.42)'); dim.addColorStop(0.45, 'rgba(46,42,70,.12)'); dim.addColorStop(1, 'rgba(46,42,70,0)'); g.fillStyle = dim; g.fillRect(0, 0, 512, 1024);
  g.fillStyle = 'rgba(27,24,35,.16)'; for (let i = 0; i < 60; i++) { const y = r(1024); g.fillRect(400 + r(60), y, r(20, 60), 2); }
  return c;
}
/** What a class door says above itself. */
export function glyphPicture(t: string): HTMLCanvasElement {
  const [c, g] = canvas(256, 192); g.fillStyle = '#fbf4e2'; g.fillRect(0, 0, 256, 192); g.strokeStyle = g.fillStyle = '#1b1823'; g.lineWidth = 5; g.strokeRect(10, 10, 236, 172);
  g.lineWidth = 12; g.lineCap = g.lineJoin = 'round';
  const s = (...p: number[]): void => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i]!, p[i + 1]!); g.stroke(); };
  if (t === '→') { s(56, 98, 128, 94, 200, 97); s(166, 64, 202, 97, 168, 130); } else if (t === '≠') { s(66, 78, 190, 75); s(64, 118, 192, 116); s(152, 42, 106, 152); } else if (t === '−') s(60, 98, 196, 95); else if (t === '=') { s(62, 78, 194, 75); s(62, 118, 194, 116); }
  else { g.font = FONT(118); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 128, 100); }
  return c;
}

type Pen = (...p: number[]) => void;
type Arc = (x: number, y: number, r: number, a?: number, b?: number, squash?: number) => void;
/** A cat that sits, seen from behind. */
const sitting = (s: Pen, arc: Arc, x: number, y: number, k: number): void => { arc(x, y, 11 * k, 2.6, 6.9, 1.7); arc(x, y - 25 * k, 7 * k); s(x - 7 * k, y - 28 * k, x - 6 * k, y - 39 * k, x - k, y - 32 * k); s(x + k, y - 32 * k, x + 6 * k, y - 39 * k, x + 7 * k, y - 28 * k); s(x + 10 * k, y + 13 * k, x + 24 * k, y + 14 * k, x + 28 * k, y + 5 * k); };
/** Six drawings in the margins of the world, in thin pencil: 256 wide, 180 high. What they say is in the story. */
const DRAWINGS: Record<keyof typeof NOTES, (s: Pen, arc: Arc) => void> = {
  bell(s, arc) {
    s(74, 14, 74, 52); arc(74, 60, 7); s(44, 122, 52, 112, 56, 84, 66, 70, 82, 70, 92, 84, 96, 112, 104, 122, 44, 122); arc(74, 128, 7, 0, 3.14); s(74, 122, 74, 129);
    s(176, 34, 176, 164); s(150, 170, 176, 154, 202, 170); s(160, 170, 176, 160); arc(176, 30, 5);
    for (const q of [-1, 1]) { s(176, 62, 176 + q * 20, 56, 176 + q * 26, 42); s(176, 80, 176 + q * 15, 76, 176 + q * 19, 66); }
  },
  tea(s, arc) {
    s(26, 104, 32, 150, 78, 150, 84, 104, 26, 104); arc(88, 124, 12, -1.4, 1.5); s(16, 156, 94, 156); s(44, 92, 38, 78, 48, 64, 42, 50); s(66, 92, 60, 78, 70, 64, 64, 50);
    s(122, 20, 232, 28, 222, 170, 112, 162, 122, 20);
    for (let i = 0; i < 6; i++) { const y = 44 + i * 19, x = 134 - i * 1.4, w = [74, 66, 78, 76, 50, 62][i]!; s(x, y, x + w * 0.3, y - 3, x + w * 0.6, y + 4, x + w, y + 5); if (i !== 5) s(x - 4, y + 5, x + w + 5, y - 1); }
    arc(196, 126, 8, 0, 6.3, 0.8); for (const [x, y] of [[182, 116], [191, 108], [202, 109], [210, 118]] as const) arc(x, y, 3.4);
  },
  shelf(s) {
    s(20, 14, 236, 12); s(20, 172, 236, 172); s(92, 14, 92, 112, 188, 112, 188, 14); for (const y of [46, 79]) s(92, y, 188, y);
    // The books stand on their heads, on the undersides of the boards.
    for (const [y, a] of [[14, [100, 109, 121, 129, 158, 168]], [46, [104, 116, 125, 150, 161, 172]], [79, [99, 108, 137, 146, 158]]] as const) a.forEach((x, i) => s(x, y, x, y + 22 + (i % 3) * 3, x + 7, y + 22 + (i % 3) * 3, x + 7, y));
    s(34, 172, 80, 44); s(56, 172, 98, 52); for (let i = 1; i < 7; i++) s(34 + i * 6.4, 172 - i * 17.8, 55 + i * 6.1, 172 - i * 17.4);
  },
  door(s, arc) {
    // Four times the same door, each one seen through the one before it.
    for (let i = 0; i < 4; i++) { const k = 0.52 ** i, x = 128, y = 174 - 8 * (1 - k), w = 56 * k, h = 160 * k; s(x - w, y, x - w, y - h, x + w, y - h, x + w, y); if (i < 3) { s(x - w * 0.42, y - h * 0.81, x + w * 0.42, y - h * 0.82); s(x - w * 0.42, y - h * 0.7, x + w * 0.42, y - h * 0.69); } }
    s(184, 14, 226, 30, 226, 182, 184, 174); arc(216, 108, 4); s(22, 174, 72, 174);
  },
  round(s, arc) {
    s(16, 172, 240, 172); for (const x of [18, 184]) s(x, 172, x, 44, x + 52, 44, x + 52, 172);
    s(70, 44, 92, 56, 92, 184, 70, 172); s(184, 44, 164, 56, 164, 184, 184, 172);
    // The same man twice: he leaves on the left, and his back half still has to come in on the right.
    arc(118, 76, 10); s(118, 87, 116, 128, 104, 172); s(116, 128, 132, 150, 138, 171); s(117, 98, 132, 112, 138, 126); s(130, 126, 148, 126, 148, 142, 130, 142, 130, 126); s(117, 98, 104, 116);
    s(202, 87, 200, 128, 194, 171); s(200, 128, 214, 150, 218, 171); arc(202, 76, 10); s(201, 98, 214, 112); s(206, 118, 226, 118, 226, 134, 206, 134, 206, 118);
  },
  key(s, arc) {
    arc(128, 66, 54, 2.2, 7.22); s(96, 109, 78, 176, 178, 176, 160, 109);
    s(84, 154, 172, 152); for (let i = 0; i < 9; i++) s(86 + i * 10, 166, 88 + i * 10, 153 - (i % 3) * 4, 92 + i * 10, 165);
    arc(118, 88, 7); s(118, 95, 118, 126, 110, 153); s(118, 126, 126, 152); s(108, 118, 118, 102, 134, 90); sitting(s, arc, 146, 142, 0.7); arc(150, 38, 9); s(94, 58, 104, 52, 114, 58);
  },
};
export function notePicture(note: string): HTMLCanvasElement {
  const [c, g] = canvas(512, 512), r = seeded(note.length * 7 + note.charCodeAt(0)), key = (note in NOTES ? note : 'tea') as keyof typeof NOTES;
  g.fillStyle = '#fbf4e2'; g.fillRect(0, 0, 512, 512); g.strokeStyle = g.fillStyle = '#4a4550'; g.lineCap = g.lineJoin = 'round';
  const s: Pen = (...p) => { for (let k = 0; k < 2; k++) { g.lineWidth = k ? 2 : 4.5; g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i]! * 2 + r(-2, 2), p[i + 1]! * 2 + r(-2, 2)); g.stroke(); } };
  const arc: Arc = (x, y, q, a = 0, b = 6.3, squash = 1) => { const p: number[] = []; for (let i = 0; i <= 18; i++) { const t = a + ((b - a) * i) / 18; p.push(x + Math.cos(t) * q, y + Math.sin(t) * q * squash); } s(...p); };
  DRAWINGS[key](s, arc);
  g.font = FONT(42); g.textAlign = 'center'; g.textBaseline = 'middle';
  const rows = ['']; for (const w of NOTES[key].text.split(' ')) { const t = `${rows[rows.length - 1]} ${w}`.trim(); if (g.measureText(t).width > 470) rows.push(w); else rows[rows.length - 1] = t; }
  rows.forEach((t, i) => g.fillText(t, 256, 438 + (i - (rows.length - 1) / 2) * 40)); return c;
}
