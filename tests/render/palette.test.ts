import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

/** Red belongs to the player. This reads every colour in the source and allows red in two places only. */
const files = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? files(`${d}/${e.name}`) : [`${d}/${e.name}`]));
const ALLOWED = new Set(['#d8321f']);
const isRed = (hex: string): boolean => {
  const h = hex.length === 4 ? [...hex.slice(1)].map(c => c + c).join('') : hex.slice(1), [r, g, b] = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255) as [number, number, number];
  const max = Math.max(r, g, b), min = Math.min(r, g, b), sat = max ? (max - min) / max : 0;
  if (max !== r || sat < 0.45 || max < 0.35) return false;
  const hue = (60 * (g - b)) / (max - min);
  return hue < 14 && hue > -25;
};
it('only the chalk is red', () => {
  const bad = files('src').flatMap(f => (readFileSync(f, 'utf8').match(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/gi) ?? []).filter(c => isRed(c) && !ALLOWED.has(c.toLowerCase())).map(c => `${f} ${c}`));
  expect(bad).toEqual([]);
  expect(isRed('#b9473f')).toBe(true);
});
