import { expect, test } from '@playwright/test';
import { LOOK, Player, WALK } from './kit';

test('menu, rooms, settings and the back button of the phone', async ({ page }) => {
  const p = await Player.open(page); await p.start(); await page.waitForTimeout(800);
  const menu = page.locator('#menu-page');
  await page.locator('#menu').tap(); await expect(menu).toContainText('The Wardrobe');
  const tick = (): Promise<number> => page.evaluate(() => window.krijt!.state.tick), was = await tick(); await page.waitForTimeout(500); expect(await tick()).toBe(was);
  await page.locator('#rooms-open').tap(); await expect(page.locator('#rooms')).toContainText('Negative Numbers'); await expect(page.locator('#room-r1-wardrobe')).toContainText('you are here');
  await page.goBack(); await expect(page.locator('#rooms')).toHaveCount(0); await expect(menu).toBeVisible();
  await page.locator('#settings-open').tap(); await page.locator('#set-leftHanded').tap(); await expect(page.locator('body')).toHaveClass(/left/); await page.locator('#set-leftHanded').tap();
  await page.locator('#done').tap(); await page.locator('#resume').tap(); await expect(menu).toHaveCount(0);
  await expect.poll(tick).toBeGreaterThan(was);
  await page.goBack(); await expect(menu).toBeVisible(); await page.locator('#restart').tap(); await expect(page.locator('#restart')).toContainText('Tap again'); await page.locator('#restart').tap(); await expect(menu).toHaveCount(0);
  expect(p.errors).toEqual([]);
});

test('half an = waits, survives a reload and can be taken back', async ({ page }) => {
  const p = await Player.open(page, '&level=r2-endless-fall'); await p.start();
  // Mr. Kwast keeps quiet while the guide talks, and this is about him.
  await page.evaluate(() => { window.krijt!.save.settings.guide = false; }); await page.waitForTimeout(2000);
  await p.tap(495, 345); await expect(page.locator('#pageui')).toBeVisible(); await page.waitForTimeout(1200);
  await p.stroke([370, 200], [560, 196]); await p.stroke([372, 250], [562, 246]);
  await expect.poll(() => p.signs()).toBe(1); await expect(page.locator('#half')).toBeVisible();
  expect(await page.evaluate(() => window.krijt!.state.signs[0]!.b)).toBeNull();
  // What Mr. Kwast says stays out of the lower half, where your hands and what you carry are.
  await expect(page.locator('#say')).toHaveText('Equal to what?'); const say = (await page.locator('#say').boundingBox())!, slip = (await page.locator('#half').boundingBox())!;
  expect(say.y).toBeGreaterThanOrEqual(slip.y + slip.height); expect(say.y + say.height).toBeLessThan(206); expect(slip.y).toBeGreaterThan(20);
  await page.reload(); await p.start(); await expect.poll(() => p.signs()).toBe(1);
  // Only the cross takes it back: the rest of the slip lets a touch through to the paper behind it.
  const under = await page.evaluate(([x, y]) => document.elementFromPoint(x!, y!)?.id, [slip.x + 30, slip.y + 26]); expect(under).toBe('c');
  await p.tap(slip.x + 30, slip.y + 26); await page.waitForTimeout(500); expect(await p.signs()).toBe(1); if (await page.locator('#pageui:not(.hidden)').count()) await page.locator('#back').tap();
  await page.locator('#half-back').tap(); await expect.poll(() => p.signs()).toBe(0); await expect(page.locator('#half')).toBeHidden();
  expect(p.errors).toEqual([]);
});

test('wiping really wipes, and a room that has changed starts again', async ({ page }) => {
  const p = await Player.open(page); await p.start(); await p.walk(0, -55, async () => (await p.where())[2]! < 1.6);
  await page.evaluate(() => { const g = window.krijt!; dispatchEvent(new Event('pagehide')); const s = JSON.parse(localStorage.getItem('krijt.v1')!); s.state.bodies = { ghost: Object.values(s.state.bodies)[0] }; s.solved = { 'r1-wardrobe': { chalk: 1, ink: [] } }; (g as unknown as { wiped: boolean }).wiped = true; localStorage.setItem('krijt.v1', JSON.stringify(s)); });
  await page.reload(); await p.start(); expect((await p.where())[2]).toBeCloseTo(2.3, 1);
  await page.locator('#menu').tap(); await page.locator('#rooms-open').tap(); await expect(page.locator('#room-r1-wardrobe')).toContainText('chalk 1, best 1'); await page.locator('#rooms-back').tap();
  await page.locator('#settings-open').tap(); await page.locator('#wipe').tap(); await page.locator('#wipe').tap(); await expect(page.locator('#start')).toHaveText('Pick it up');
  expect(p.errors).toEqual([]);
});

test('the credits show what the player wrote and lead back', async ({ page }) => {
  const p = await Player.open(page); await p.start();
  await page.evaluate(() => { const g = window.krijt!; g.save.solved['r1-wardrobe'] = { chalk: 1, ink: [{ id: 1, strokes: [[[-0.3, 0, 0.5], [0, 0.03, 0.6], [0.3, 0, 0.5]]] }] }; g.credits(); });
  expect(await page.locator('#credits canvas').count()).toBeGreaterThan(5);
  await page.waitForTimeout(1700); for (let i = 0; i < 8; i++) await page.locator('#credits').tap({ position: { x: 60, y: 200 } });
  await page.locator('#credits-done').tap(); await expect(page.locator('#credits')).toHaveCount(0); await expect(page.locator('#menu')).toBeVisible();
  expect(p.errors).toEqual([]);
});

test('the guide tells a new player what to do, above the middle of the screen', async ({ page }) => {
  const p = await Player.open(page), card = page.locator('#coach .card'); await p.start();
  await expect(card).toHaveText('Push the left stick up and hold it to walk.'); const at = (await card.boundingBox())!; expect(at.y + at.height).toBeLessThan(206);
  await p.walk(0, -50, async () => /wardrobe/.test(await card.innerText())); await p.tap(457, 235); await expect(card).toContainText('Draw one line'); await page.waitForTimeout(1200);
  await p.stroke([370, 206], [560, 204]); await expect(card).toContainText('Press play'); await page.locator('#freeze').tap(); await expect(card).toContainText('fall up'); await expect(card).toContainText('walk out');
  expect(p.errors).toEqual([]);
});

test('a swipe to look around is not the second half of an =, one level stroke is', async ({ page }) => {
  const p = await Player.open(page, '&level=r2-here-is-there'); await p.start(); await page.waitForTimeout(1500);
  // The first half is there and the page for the second one is open, without the player having noticed.
  await page.evaluate(async () => {
    const g = window.krijt! as unknown as { queue: unknown[]; openPage(t: unknown): void }; g.queue.push({ t: 'write', kind: 'equals', target: { on: 'surface', id: 'wall', u: 0, v: 0 }, ink: 0 }, { t: 'freeze', on: true });
    await new Promise(r => setTimeout(r, 400)); g.openPage({ on: 'surface', id: 'ceiling', u: 0, v: 0 });
  });
  const whole = (): Promise<boolean> => page.evaluate(() => !!window.krijt!.state.signs[0]?.b);
  // A page takes a stroke when you lean over it and nothing is crumbling. On a slow machine that can take seconds.
  const blank = (): Promise<unknown> => page.waitForFunction(() => { const g = window.krijt! as unknown as { lean: number; page: { raw: unknown[]; crumble: number } | null }; return g.lean > 0.9 && g.page && !g.page.raw.length && g.page.crumble < 0; });
  await blank(); await p.stroke([420, 300], [500, 120]); await page.waitForFunction(() => (window.krijt! as unknown as { page: { crumble: number } }).page.crumble >= 0); await blank(); expect(await whole()).toBe(false); await expect(page.locator('#pageui')).toBeVisible();
  await p.stroke([370, 210], [560, 204]); await expect.poll(whole).toBe(true);
  expect(p.errors).toEqual([]);
});

test('a clock counts back while you rewind, also when you only stood still', async ({ page }) => {
  const p = await Player.open(page), clock = page.locator('#rewound'); await p.start(); await page.waitForTimeout(3000); await expect(clock).toBeHidden();
  const b = (await page.locator('#rewind').boundingBox())!, touch = (type: 'pointerdown' | 'pointerup'): Promise<void> => page.locator('#rewind').dispatchEvent(type, { clientX: b.x + 30, clientY: b.y + 30, isPrimary: true });
  await touch('pointerdown'); await expect(clock).toBeVisible(); await expect(clock).toContainText(/\d+ s back|The start/); await expect(clock).toHaveText('The start', { timeout: 15_000 });
  const c = (await clock.boundingBox())!; expect(c.y + c.height).toBeLessThan(b.y);
  await touch('pointerup'); await expect(clock).toBeHidden(); expect(p.errors).toEqual([]);
});

test('one tap wipes your own sign, also while time runs', async ({ page }) => {
  const p = await Player.open(page, '&level=r2-endless-fall'); await p.start(); await page.waitForTimeout(2000);
  await p.tap(495, 345); await expect(page.locator('#pageui')).toBeVisible(); await page.waitForTimeout(1200);
  await p.stroke([370, 200], [560, 196]); await p.stroke([372, 250], [562, 246]); await expect.poll(() => p.signs()).toBe(1);
  await page.locator('#freeze.go').tap(); await expect.poll(() => page.evaluate(() => window.krijt!.state.frozen)).toBe(false); await page.waitForTimeout(800);
  await p.tap(495, 345); await expect.poll(() => p.signs()).toBe(0);
  expect(await page.evaluate(() => window.krijt!.state.frozen)).toBe(false); expect(p.errors).toEqual([]);
});

test('turning back time halts before a sign is lost', async ({ page }) => {
  const p = await Player.open(page, '&level=r1-wardrobe'); await p.start(); await page.waitForTimeout(1500);
  await page.evaluate(() => { const g = window.krijt!; g.held = true; for (let i = 0; i < 20; i++) g.advance(1000 / 60); });
  // A sign, and then a second and a half in which something happens.
  const at = await page.evaluate(() => {
    const g = window.krijt! as unknown as { queue: unknown[]; advance(ms: number): void; state: { signs: unknown[]; tick: number } };
    g.queue.push({ t: 'write', kind: 'minus', ink: 0, target: { on: 'body', id: 'wardrobe', face: '+z', u: 0, v: 0 } }); for (let i = 0; i < 90; i++) g.advance(1000 / 60);
    return g.state.signs.length;
  });
  expect(at).toBe(1);
  await page.locator('#rewind').dispatchEvent('pointerdown');
  const seen = await page.evaluate(() => { const g = window.krijt!, out: [number, number][] = []; for (let i = 0; i < 400; i++) { g.advance(1000 / 60); out.push([g.state.tick, g.state.signs.length]); } return out; });
  await page.locator('#rewind').dispatchEvent('pointerup');
  const gone = seen.findIndex(s => s[1] === 0), halt = seen[gone - 1]![0]; expect(gone).toBeGreaterThan(40);
  expect(seen.filter(s => s[0] === halt).length).toBeGreaterThan(35);
});

test('two sticks: holding the right one aside keeps turning, while the left one walks', async ({ page }) => {
  const p = await Player.open(page); await p.start(); await expect(page.locator('#stick-walk')).toBeVisible();
  // They are where the test thinks they are, and no button lies over them.
  for (const [id, at] of [['#stick-walk', WALK], ['#stick-look', LOOK]] as const) {
    const b = (await page.locator(id).boundingBox())!; expect(Math.hypot(b.x + b.width / 2 - at[0], b.y + b.height / 2 - at[1])).toBeLessThan(1);
    for (const o of ['#rewind', '#freeze', '#context', '#menu', '#hint-now']) { const q = await page.locator(o).boundingBox(); if (q) expect(q.x + q.width <= b.x || q.x >= b.x + b.width || q.y + q.height <= b.y || q.y >= b.y + b.height, `${o} beside ${id}`).toBe(true); }
  }
  const eye = (): Promise<{ yaw: number; pitch: number; tick: number }> => page.evaluate(() => { const s = window.krijt!.state; return { yaw: s.player.yaw, pitch: s.player.pitch, tick: s.tick }; }), a = await eye();
  // More than half a turn in one go, to the right, and level.
  let sum = 0, last = a.yaw; await p.turn(52, 5, async () => { const y = (await eye()).yaw; sum += Math.atan2(Math.sin(y - last), Math.cos(y - last)); last = y; return sum < -3.5; });
  expect((await eye()).pitch).toBeCloseTo(a.pitch, 2);
  await page.waitForTimeout(600); const rest = (await eye()).yaw; await page.waitForTimeout(400); expect((await eye()).yaw).toBe(rest);
  await p.turn(0, -50, async () => (await eye()).pitch > 0.3);
  // A tap on a stick is not a tap on the paper behind it, and walking lets time run again.
  await p.tap(...WALK); await page.waitForTimeout(300); await expect(page.locator('#pageui')).toBeHidden();
  await page.locator('#freeze').tap(); await expect.poll(() => page.evaluate(() => window.krijt!.state.frozen)).toBe(true); await p.walk(0, 50, () => page.evaluate(() => !window.krijt!.state.frozen));
  // Beside the sticks a swipe still looks around, on the left side too.
  const was = await eye(), spot = await p.where(); await p.stroke([330, 200], [230, 200]); await expect.poll(async () => Math.abs((await eye()).yaw - was.yaw)).toBeGreaterThan(0.15); const now = await p.where(); expect(Math.hypot(now[0]! - spot[0]!, now[2]! - spot[2]!)).toBeLessThan(0.3);
  expect(p.errors).toEqual([]);
});
