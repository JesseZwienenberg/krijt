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
export function boardPicture(size: [number, number], lines: string[], write = 1): HTMLCanvasElement {
  const w = 1024, h = Math.round((w * size[1]) / size[0]), [c, g] = canvas(w, h), r = seeded(9);
  g.fillStyle = '#23453f'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) { g.save(); g.translate(r(w), r(h)); g.rotate(r(-0.4, 0.4)); g.fillStyle = `rgba(225,240,230,${r(0.01, 0.035)})`; g.beginPath(); g.ellipse(0, 0, r(60, 300), r(12, 60), 0, 0, 7); g.fill(); g.restore(); }
  const [t, k] = canvas(w, h);
  k.fillStyle = '#f5f4e6'; k.textBaseline = 'middle'; k.textAlign = 'left';
  const total = lines.reduce((n, l) => n + l.length, 0);
  let left = Math.ceil(total * write), s = Math.min(170, (h * 0.8) / lines.length);
  k.font = FONT(s);
  const wide = Math.max(...lines.map(l => k.measureText(l).width));
  if (wide > w * 0.86) { s *= (w * 0.86) / wide; k.font = FONT(s); }
  lines.forEach((l, i) => { k.save(); k.translate(w * 0.075, h / 2 + (i - (lines.length - 1) / 2) * s * 1.12); k.rotate(-0.012 + (i % 2) * 0.02); k.fillText(l.slice(0, Math.max(0, left)), 0, 0); k.restore(); left -= l.length; });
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
