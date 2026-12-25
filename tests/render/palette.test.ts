import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

/** Red belongs to the player. This reads every colour in the source and allows red in two places only. */
const files = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? files(`${d}/${e.name}`) : [`${d}/${e.name}`]));
const ALLOWED = new Set(['#d8321f']);
const isRed = (hex: string): boolean => {
  const h = hex.length === 4 ? [...hex.slice(1)].map(c => c + c).join('') : hex.slice(1), [r, g, b] = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255) as [number, number, number];
  const max = Math.max(r, g, b), min = Math.min(r, g, b), sat = max ? (max - min) / max : 0;
  if (max !== r || max < 0.35) return false;
  const hue = (60 * (g - b)) / (max - min);
  // A pale red is pink, and salmon counts too: players took it for red.
  return (sat >= 0.45 && hue < 14 && hue > -25) || (sat >= 0.18 && max > 0.6 && hue < 23 && hue > -40);
};
it('only the chalk is red', () => {
  const bad = files('src').flatMap(f => (readFileSync(f, 'utf8').match(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/gi) ?? []).filter(c => isRed(c) && !ALLOWED.has(c.toLowerCase())).map(c => `${f} ${c}`));
  expect(bad).toEqual([]);
  for (const c of ['#b9473f', '#f2b18b', '#e8a598', '#dc8f8f', '#f0c8c4']) expect(isRed(c)).toBe(true);
  for (const c of ['#ecd48c', '#c98a4e', '#d9b14e']) expect(isRed(c)).toBe(false);
});
