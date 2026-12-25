import { expect, test } from '@playwright/test';
import { Player } from './kit';

test('puzzle 1 by touch: draw, rewind, draw again, walk out', async ({ page }) => {
  const p = await Player.open(page);
  await p.start();
  await page.waitForTimeout(2500);
  const write = async (): Promise<void> => {
    await p.tap(457, 235); await expect(page.locator('#pageui')).toBeVisible(); await page.waitForTimeout(1200);
    await p.stroke([350, 230], [580, 222]); await expect.poll(() => p.signs()).toBe(1);
  };
  await write();
  await page.locator('#freeze').tap();
  await expect.poll(() => p.solved()).toBe(true);
  // Backwards until the sign is un-drawn.
  await page.locator('#rewind').dispatchEvent('pointerdown'); await expect.poll(() => p.signs(), { timeout: 60_000 }).toBe(0); await page.locator('#rewind').dispatchEvent('pointerup');
  expect(await p.solved()).toBe(false);
  if (await page.locator('#freeze.go').count()) await page.locator('#freeze').tap();
  await page.waitForTimeout(800);
  await write();
  await p.walk(0, -55, async () => (await page.locator('#result').count()) > 0);
  await expect(page.locator('#result')).toContainText('Elegant.');
  expect(p.errors).toEqual([]);
});

test('starts offline and resumes where it was', async ({ page, context }) => {
  const p = await Player.open(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await p.start(); await p.walk(0, -55, async () => (await p.where())[2]! < 1.2);
  // The slow test machine can need more than half a second for one frame. So count ticks of the game, not seconds.
  const look = (): Promise<[number, number[]]> => page.evaluate(() => [window.krijt!.state.tick, [...window.krijt!.state.player.pos]]);
  let [tick, was] = await look(); await expect.poll(async () => { const [t, now] = await look(); if (t < tick + 12) return false; const still = now.every((n, i) => Math.abs(n - was[i]!) < 1e-4); [tick, was] = [t, now]; return still; }, { intervals: [200], timeout: 60_000 }).toBe(true);
  await context.setOffline(true); await page.reload(); await expect(page.locator('#start')).toHaveText('Go on');
  const now = await p.where(); now.forEach((n, i) => expect(n).toBeCloseTo(was[i]!, 1));
  await p.start(); await page.waitForTimeout(500);
  expect(p.errors).toEqual([]);
});
