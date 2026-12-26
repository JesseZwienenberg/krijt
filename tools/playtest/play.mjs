/**
 * Plays the game blind: screenshots and touches, and nothing else.
 *
 *   node tools/playtest/play.mjs open <room> [port]   starts the room in a hidden phone (915 × 412), and keeps running: put it in the background
 *   node tools/playtest/play.mjs <command> [port]     does one thing, and prints the picture that shows the result
 *
 * Commands (x to the right, y down, in pixels of the screen; time only runs while a command does):
 *   look                          a new picture, without doing anything
 *   tap x y                       a short touch
 *   draw x1 y1 x2 y2 [x3 y3 …]    one finger along these points: for writing, and for dragging a sign
 *   turn dx dy                    a swipe beside the sticks: looks around. 300 is about 50 degrees
 *   spin dx dy seconds            the right thumb holds the look stick: 50 0 keeps turning to the right, 0 -50 looks up
 *   walk dx dy seconds            the left thumb holds the walk stick: 0 -50 is forward, 50 0 is to the right
 *   hold x y seconds              keeps a finger on a place, for example on the rewind button
 *   wait seconds
 * Several commands in one call are separated by a comma: "turn 200 0 , walk 0 -50 1.5".
 * While something takes longer than a second, a strip of what happened on the way is saved too.
 */
import http from 'node:http';
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';

const args = process.argv.slice(2);
if (args[0] === 'open') await serve(args[1], Number(args[2] ?? 4600));
else {
  const last = Number(args.at(-1)), port = args.length > 1 && last >= 4600 && last < 4700 ? (args.pop(), last) : 4600;
  const req = http.request({ port, method: 'POST' }, r => { let t = ''; r.on('data', d => (t += d)); r.on('end', () => console.log(t)); }); req.on('error', () => console.log('Nothing is open on this port yet.')); req.end(args.join(' '));
}

async function serve(room, port) {
  const dir = `/tmp/playtest-${port}`; mkdirSync(dir, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await (await browser.newContext({ viewport: { width: 915, height: 412 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' })).newPage(), cdp = await page.context().newCDPSession(page);
  page.on('pageerror', e => console.log('error', String(e)));
  await page.goto(`${process.env.URL ?? 'http://localhost:4173/'}?debug&r=1${room && room !== 'new' ? `&level=${room}` : ''}`); await page.addStyleTag({ content: '#debug{display:none!important}' }); await page.locator('#start').tap(); await page.evaluate(() => { window.krijt.held = true; });
  let n = 0;
  const run = async (seconds, strip) => {
    const frames = Math.max(1, Math.round(seconds * 60)), every = 45;
    for (let i = 0; i < frames; i += every) { const k = Math.min(every, frames - i); await page.evaluate(async k => { await new Promise(r => requestAnimationFrame(r)); for (let j = 0; j < k; j++) window.krijt.advance(1000 / 60 + 1e-6, j === k - 1); }, k); if (strip && frames > 60) strip.push((await page.screenshot({ type: 'jpeg', quality: 60 })).toString('base64')); }
  };
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  const path = async (points, after = 0.05) => { await touch('touchStart', ...points[0]); for (let i = 1; i < points.length; i++) for (let k = 1; k <= 8; k++) { await touch('touchMove', points[i - 1][0] + ((points[i][0] - points[i - 1][0]) * k) / 8, points[i - 1][1] + ((points[i][1] - points[i - 1][1]) * k) / 8); await run(0.017); } await run(after); await touch('touchEnd'); };
  const one = async (line, strip) => {
    const [name, ...rest] = line.trim().split(/\s+/), a = rest.map(Number); if (a.some(Number.isNaN)) return `not a number in "${line}"`;
    switch (name) {
      case 'look': break;
      case 'tap': await Promise.all([touch('touchStart', a[0], a[1]), touch('touchEnd')]); await run(+(process.env.TAP ?? 0.8)); break;
      case 'draw': { const p = []; for (let i = 0; i + 1 < a.length; i += 2) p.push([a[i], a[i + 1]]); if (p.length < 2) return 'draw needs two points'; await path(p); break; }
      case 'turn': { let [dx, dy = 0] = a; while (Math.abs(dx) > 1 || Math.abs(dy) > 1) { const x = Math.max(-200, Math.min(200, dx)), y = Math.max(-150, Math.min(150, dy)); await path([[620, 200], [620 + Math.sign(x || 1) * 20, 200], [620 + x, 200 + y]], 0.15); dx -= x; dy -= y; } break; }
      case 'spin': case 'walk': { const [dx, dy, s = 1] = a, x = name === 'walk' ? 84 : 831, y = 336; await touch('touchStart', x, y); await touch('touchMove', x + dx / 2, y + dy / 2); await run(0.017); await touch('touchMove', x + dx, y + dy); await run(s, strip); await touch('touchEnd'); await run(0.1); break; }
      case 'hold': await touch('touchStart', a[0], a[1]); await run(a[2] ?? 1, strip); await touch('touchEnd'); await run(0.1); break;
      case 'wait': await run(a[0] ?? 1, strip); break;
      default: return `unknown command "${name}"`;
    }
    return '';
  };
  /** Small pictures next to each other, drawn by an empty page. */
  const montage = async (shots, file) => {
    const keep = shots.length > 12 ? shots.filter((_, i) => i % Math.ceil(shots.length / 12) === 0) : shots, p = await browser.newPage({ viewport: { width: 1380, height: Math.ceil(keep.length / 3) * 207 } });
    await p.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(3,460px)">${keep.map(s => `<img width=460 height=207 src="data:image/jpeg;base64,${s}">`).join('')}`); await p.screenshot({ path: file, type: 'jpeg', quality: 75 }); await p.close();
  };
  await run(2.5);
  http.createServer((q, r) => {
    let body = ''; q.on('data', d => (body += d)); q.on('end', async () => {
      const strip = [], out = [];
      try { for (const line of body.split(',')) if (line.trim()) { const e = await one(line, strip); if (e) { out.push(e); break; } } } catch (e) { out.push(String(e)); }
      await run(0.017); const file = `${dir}/${String(++n).padStart(3, '0')}.jpg`; await page.screenshot({ path: file, type: 'jpeg', quality: 85 }); out.push(`picture: ${file}`);
      if (strip.length > 1) { const s = file.replace('.jpg', '-strip.jpg'); await montage(strip, s); out.push(`on the way, every 0.75 s: ${s}`); }
      r.end(out.join('\n'));
    });
  }).listen(port, () => console.log(`ready on port ${port}`));
}
