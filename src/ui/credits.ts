import type { InkPoint } from '../render/handwriting';

/** What passes by at the end, one card at a time. The first line of a card is written large. */
export const CREDITS: string[][] = [
  ['Krijt'],
  ['All handwriting', 'you'],
  ['All mistakes', 'also you', 'Thank you for those.'],
  ['The proof', 'Mr. Kwast'],
  ['The contradiction', 'you'],
  ['The lemma', 'Lemma, as herself'],
  ['The lettering', 'Caveat, by Impallari Type'],
  ['The drawing table', 'three.js'],
  ['Mr. Kwast has gone outside.', 'Which was to be shown.'],
];

/** One sign in the player's own hand, with the grain of chalk on paper. */
function chalked(strokes: readonly (readonly InkPoint[])[], tall: number): HTMLCanvasElement {
  const all = strokes.flat(), xs = all.map(p => p[0]), ys = all.map(p => p[1]), pad = 0.08, x0 = Math.min(...xs) - pad, y1 = Math.max(...ys) + pad, w = Math.max(...xs) + pad - x0, h = y1 - Math.min(...ys) + pad;
  const ratio = Math.min(2, devicePixelRatio || 1), k = tall / 0.8, c = document.createElement('canvas'); c.width = Math.ceil(w * k * ratio); c.height = Math.ceil(h * k * ratio); c.style.width = `${w * k}px`; c.style.height = `${h * k}px`;
  const g = c.getContext('2d'); if (!g) return c;
  g.scale(k * ratio, k * ratio); g.translate(-x0, y1); g.scale(1, -1); g.strokeStyle = '#d8321f'; g.lineCap = g.lineJoin = 'round';
  for (const s of strokes) for (let i = 1; i < s.length; i++) { const a = s[i - 1]!, b = s[i]!; g.lineWidth = 0.05 * (0.75 + 0.5 * b[2]); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000';
  for (let i = 0; i < w * h * 5200; i++) { g.globalAlpha = 0.3 + Math.random() * 0.5; const r = 0.002 + Math.random() * 0.0055; g.fillRect(x0 + Math.random() * w, y1 - Math.random() * h, r * 1.6, r); }
  return c;
}

/** The end: cards of text while the player's handwriting drifts past. A tap turns the card, the last one stays with a button. */
export function credits(root: HTMLElement, hands: readonly { strokes: readonly (readonly InkPoint[])[] }[], o: { calm: boolean; done(): void; cards?: string[][]; seconds?: number }): HTMLElement {
  const sheet = document.createElement('div'), sky = document.createElement('div'), card = document.createElement('div'), cards = o.cards ?? CREDITS, seconds = o.seconds ?? 3.8;
  sheet.id = 'credits'; sheet.className = 'sheet'; sky.className = o.calm ? 'sky calm' : 'sky'; card.className = 'card'; card.setAttribute('role', 'status'); sheet.append(sky, card);
  const real = hands.filter(h => h.strokes.some(s => s.length > 1)).slice(-28);
  // Lanes above and below the text, so that nothing covers a word.
  if (real.length) for (let i = 0; i < Math.max(real.length, 9); i++) {
    const c = chalked(real[i % real.length]!.strokes, 52 + ((i * 37) % 40)), far = ((i * 53) % 10) / 10; c.className = 'drift'; c.style.top = `${(i + Math.floor(i / real.length)) % 2 ? 72 + far * 9 : 3 + far * 9}%`;
    if (o.calm) c.style.left = `${4 + ((i * 61) % 88)}%`; else { c.style.animationDuration = `${26 + ((i * 29) % 15)}s`; c.style.animationDelay = `${i * 3.1 - 9}s`; }
    c.style.opacity = `${0.75 + 0.2 * (1 - far)}`; c.style.rotate = `${((i * 47) % 22) - 11}deg`; sky.append(c);
  }
  let n = -1, timer = 0;
  const show = (): void => {
    clearTimeout(timer); if (++n >= cards.length) return;
    const [big = '', ...rest] = cards[n]!, h = document.createElement('h2'); h.textContent = big;
    card.classList.remove('on'); void card.offsetWidth; card.replaceChildren(h, ...rest.map(t => { const p = document.createElement('p'); p.textContent = t; return p; })); card.classList.add('on');
    if (n < cards.length - 1) { timer = window.setTimeout(show, seconds * 1000); return; }
    const b = document.createElement('button'); b.className = 'word'; b.id = 'credits-done'; b.textContent = 'Back to school'; b.addEventListener('click', e => { e.stopPropagation(); clearTimeout(timer); o.done(); }); card.append(b); card.classList.add('last');
  };
  // Not at once: a finger that is still busy opening the door should not skip anything.
  const born = performance.now(); sheet.addEventListener('click', () => { if (performance.now() - born > 1500 && n < cards.length - 1) show(); });
  root.append(sheet); show(); return sheet;
}
