// Draws the app icons: a red chalk = on paper. Run with: node tools/icon.mjs
import { chromium } from '@playwright/test';
import { writeFileSync } from 'node:fs';
const b = await chromium.launch(), p = await b.newPage();
for (const [name, n, pad] of [['icon-192', 192, 0], ['icon-512', 512, 0], ['icon-maskable-512', 512, 0.12]]) {
  const url = await p.evaluate(([n, pad]) => {
    const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    g.fillStyle = '#f8f2e3'; g.fillRect(0, 0, n, n); g.lineCap = 'round'; g.strokeStyle = '#1b1823';
    const k = n * (1 - pad * 2), o = n * pad; for (const [i, w] of [[0.07, 0.022], [0.12, 0.008]]) { g.lineWidth = k * w; g.beginPath(); const a = o + k * i, z = o + k * (1 - i); g.moveTo(a, a + k * 0.01); g.lineTo(z, a); g.lineTo(z - k * 0.01, z); g.lineTo(a + k * 0.006, z - k * 0.008); g.closePath(); g.stroke(); }
    for (const [y, d] of [[0.39, -0.02], [0.61, 0.015]]) for (let i = 0; i < 2600; i++) { const t = r(), q = (r() + r() + r()) / 1.5 - 1; g.fillStyle = `rgba(216,50,31,${0.35 + r() * 0.6})`; const x = o + k * (0.25 + t * 0.5), Y = o + k * (y + d * t + 0.008 * Math.sin(t * 5) + q * 0.052); g.beginPath(); g.arc(x, Y, k * (0.004 + r() * 0.007), 0, 7); g.fill(); }
    return c.toDataURL('image/png');
  }, [n, pad]);
  writeFileSync(new URL(`../public/${name}.png`, import.meta.url), Buffer.from(url.split(',')[1], 'base64'));
}
await b.close();
