import * as THREE from 'three';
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

/** The painted world outside: hills, a road that leaves, a sky with weather in it. */
export function outsidePicture(w: number, h: number): HTMLCanvasElement {
  const H = 1024, W = Math.max(256, Math.min(2048, Math.round((H * w) / h))), [c, g] = canvas(W, H), r = seeded(77);
  const sky = g.createLinearGradient(0, 0, 0, H * 0.6); ['#5a9fd0', '#8cc3dc', '#cfe3d6', '#f8dfae'].forEach((k, i) => sky.addColorStop(i / 3, k)); g.fillStyle = sky; g.fillRect(0, 0, W, H);
  const wash = (n: number, x: () => number, y: () => number, a: number, b: number, col: string): void => { g.fillStyle = col; for (let i = 0; i < n; i++) { g.beginPath(); g.ellipse(x(), y(), r(a, a * 2.4), r(b, b * 1.8), r(-0.15, 0.15), 0, 7); g.fill(); } };
  g.fillStyle = 'rgba(255,246,214,.9)'; g.beginPath(); g.arc(W * 0.68, H * 0.36, 46, 0, 7); g.fill(); wash(9, () => W * 0.68, () => H * 0.36, 70, 60, 'rgba(255,236,180,.10)');
  for (let k = 0; k < 6; k++) { const x = r(W), y = r(H * 0.08, H * 0.34), s = r(26, 60); for (let i = 0; i < 16; i++) { g.fillStyle = `rgba(255,252,242,${r(0.18, 0.4)})`; g.beginPath(); g.arc(x + r(-s * 2.4, s * 2.4), y - r(s * 0.7), r(s * 0.4, s), 0, 7); g.fill(); } g.fillStyle = 'rgba(120,140,190,.16)'; g.beginPath(); g.ellipse(x, y + s * 0.35, s * 2.8, s * 0.4, 0, 0, 7); g.fill(); }
  const hill = (y: number, amp: number, f: number, col: string): void => { g.fillStyle = col; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 8) g.lineTo(x, y + Math.sin(x * f + y) * amp + Math.sin(x * f * 2.7) * amp * 0.35); g.lineTo(W, H); g.fill(); };
  hill(H * 0.52, 26, 0.006, '#8fb3b8'); hill(H * 0.57, 24, 0.009, '#7fae8a'); hill(H * 0.63, 20, 0.012, '#8dbb62');
  for (let i = 0; i < 60; i++) { const x = r(W), y = H * r(0.55, 0.66), s = r(8, 22); g.fillStyle = r() > 0.5 ? 'rgba(79,125,74,.75)' : 'rgba(95,158,94,.75)'; g.beginPath(); g.arc(x, y, s, 0, 7); g.arc(x + s, y + 4, s * 0.8, 0, 7); g.fill(); }
  const field = g.createLinearGradient(0, H * 0.66, 0, H); field.addColorStop(0, '#b9cf6e'); field.addColorStop(1, '#6fa653'); g.fillStyle = field; g.fillRect(0, H * 0.68, W, H);
  wash(50, () => r(W), () => H * r(0.7, 1), 40, 10, 'rgba(226,196,108,.16)'); wash(40, () => r(W), () => H * r(0.72, 1), 50, 9, 'rgba(60,120,80,.13)');
  // The road starts at your feet.
  g.fillStyle = '#eadfc0'; g.beginPath(); g.moveTo(W * 0.3, H); g.bezierCurveTo(W * 0.44, H * 0.86, W * 0.72, H * 0.8, W * 0.5, H * 0.72); g.bezierCurveTo(W * 0.42, H * 0.68, W * 0.56, H * 0.65, W * 0.55, H * 0.625); g.lineTo(W * 0.56, H * 0.625); g.bezierCurveTo(W * 0.59, H * 0.655, W * 0.47, H * 0.68, W * 0.56, H * 0.715); g.bezierCurveTo(W * 0.88, H * 0.8, W * 0.68, H * 0.88, W * 0.74, H); g.fill();
  for (let i = 0; i < 240; i++) { const y = H * r(0.74, 1), k = (y / H - 0.7) * 3.4; g.strokeStyle = r() > 0.4 ? 'rgba(66,110,58,.5)' : 'rgba(217,155,53,.55)'; g.lineWidth = 1 + k * 2; const x = r(W); g.beginPath(); g.moveTo(x, y); g.lineTo(x + r(-6, 6) * k, y - r(8, 30) * k); g.stroke(); }
  for (let i = 0; i < 50; i++) { const y = H * r(0.76, 0.99); g.fillStyle = ['#fff6da', '#e2c46c', '#6f5a86', '#5fa9c4'][Math.floor(r(4))]!; g.beginPath(); g.arc(r(W), y, 1.5 + (y / H - 0.74) * 18, 0, 7); g.fill(); }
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

interface Picture { size(o: Record<string, unknown>): [number, number]; draw(o: Record<string, unknown>): HTMLCanvasElement; cut?: boolean; wet?: boolean; lift?: number }
const opt = (o: Record<string, unknown>, k: string, d: number): number => (typeof o[k] === 'number' ? (o[k] as number) : d);
/** Props that are pictures; the view makes them. `lift` is the height of their middle above the place of the prop. */
export const PICTURES: Record<string, Picture> = {
  map: { size: () => [0.95, 1.26], draw: mapPicture },
  clock: { size: () => [0.5, 0.5], draw: clockPicture, cut: true },
  portrait: { size: () => [0.82, 1.1], draw: portraitPicture, lift: 2.2 },
  outside: { size: o => [opt(o, 'w', 2), opt(o, 'h', 3)], draw: o => outsidePicture(opt(o, 'w', 2), opt(o, 'h', 3)), wet: true },
};
/** Ink on whatever is behind it. */
export const DECALS: Record<string, Picture & { strength: number }> = {
  kwast: { size: o => [opt(o, 'h', 2) / 2, opt(o, 'h', 2)], draw: kwastPicture, strength: 0.42 },
  blot: { size: o => [opt(o, 'r', 0.5) * 2, opt(o, 'r', 0.5) * 2], draw: o => blotPicture(opt(o, 'seed', 1)), strength: 1 },
};
/** What a class door says above itself. */
export function glyphPicture(t: string): HTMLCanvasElement {
  const [c, g] = canvas(256, 192); g.fillStyle = '#fbf4e2'; g.fillRect(0, 0, 256, 192); g.strokeStyle = g.fillStyle = '#1b1823'; g.lineWidth = 5; g.strokeRect(10, 10, 236, 172);
  g.lineWidth = 12; g.lineCap = g.lineJoin = 'round';
  const s = (...p: number[]): void => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i]!, p[i + 1]!); g.stroke(); };
  if (t === '→') { s(56, 98, 128, 94, 200, 97); s(166, 64, 202, 97, 168, 130); } else if (t === '≠') { s(66, 78, 190, 75); s(64, 118, 192, 116); s(152, 42, 106, 152); } else if (t === '−') s(60, 98, 196, 95); else if (t === '=') { s(62, 78, 194, 75); s(62, 118, 194, 116); }
  else { g.font = FONT(118); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 128, 100); }
  return c;
}

/** Small drawings in the margins of the world, in thin pencil. An unknown name gives a cup that is still warm. */
const NOTES: Record<string, (s: (...p: number[]) => void, arc: (x: number, y: number, r: number, a?: number, b?: number) => void) => void> = {
  cup(s, arc) { s(80, 110, 88, 200, 168, 200, 176, 110); s(72, 110, 184, 108); arc(184, 148, 24, -1.4, 1.5); s(108, 92, 100, 74, 112, 58, 104, 38); s(144, 92, 136, 74, 148, 58, 140, 38); },
};
export function notePicture(note: string): HTMLCanvasElement {
  const [c, g] = canvas(256, 256), r = seeded(note.length * 7 + note.charCodeAt(0)); g.fillStyle = '#fbf4e2'; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = '#4a4550'; g.lineCap = g.lineJoin = 'round';
  const s = (...p: number[]): void => { for (let k = 0; k < 2; k++) { g.lineWidth = k ? 2 : 4.5; g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i]! + r(-2, 2), p[i + 1]! + r(-2, 2)); g.stroke(); } };
  const arc = (x: number, y: number, q: number, a = 0, b = 6.3): void => { const p: number[] = []; for (let i = 0; i <= 18; i++) { const t = a + ((b - a) * i) / 18; p.push(x + Math.cos(t) * q, y + Math.sin(t) * q); } s(...p); };
  (NOTES[note] ?? NOTES.cup!)(s, arc); return c;
}
