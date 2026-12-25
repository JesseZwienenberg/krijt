import { expect, test } from '@playwright/test';
import { Player } from './kit';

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
  const p = await Player.open(page, '&level=r2-endless-fall'); await p.start(); await page.waitForTimeout(2000);
  await p.tap(800, 190); await expect(page.locator('#pageui')).toBeVisible(); await page.waitForTimeout(1200);
  await p.stroke([370, 200], [560, 196]); await p.stroke([372, 250], [562, 246]);
  await expect.poll(() => p.signs()).toBe(1); await expect(page.locator('#half')).toBeVisible();
  expect(await page.evaluate(() => window.krijt!.state.signs[0]!.b)).toBeNull();
  // What Mr. Kwast says stays out of the lower half, where your hands and what you carry are.
  await expect(page.locator('#say')).toHaveText('Equal to what?'); const say = (await page.locator('#say').boundingBox())!, slip = (await page.locator('#half').boundingBox())!;
  expect(say.y).toBeGreaterThanOrEqual(slip.y + slip.height); expect(say.y + say.height).toBeLessThan(206); expect(slip.y).toBeGreaterThan(20);
  await page.reload(); await p.start(); await expect.poll(() => p.signs()).toBe(1);
  await page.locator('#half').tap(); await expect.poll(() => p.signs()).toBe(0); await expect(page.locator('#half')).toBeHidden();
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
