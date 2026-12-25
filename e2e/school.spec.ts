import { expect, test } from '@playwright/test';
import { LEVELS, levelById } from '../src/content';
import { Hands } from './hands';
import { Player } from './kit';

/** The whole game with two thumbs, from the first page to the credits, without a reload. */
test('from the front hall to the grass outside', async ({ page }) => {
  test.setTimeout(1_500_000);
  const p = await Player.open(page, ''); await p.start(); const h = await Hands.on(page), here = (): Promise<string> => page.evaluate(() => window.krijt!.save.level);
  for (const room of [1, 2, 3] as const) {
    expect(await here()).toBe('hall'); await h.tick(500);
    expect(await page.evaluate(() => window.krijt!.save.proof)).toBe(room - 1);
    await h.path(levelById('hall')!, [-4.9, 1.8], [-4.9, -2.4], [-8, -2.4]); await h.tick(90); expect(await here()).toBe('corridor');
    if (room === 1) await h.path(levelById('corridor')!, [0, -2.6], [3.2, -2.6]);
    else if (room === 2) await h.path(levelById('corridor')!, [0, -8], [-3.2, -8]);
    else { h.room(levelById('corridor')!); await h.do({ do: 'walk', x: 0, z: -12, push: false }); await h.backwards(Math.PI); }
    await h.tick(90);
    for (const level of LEVELS.filter(l => l.room === room)) {
      await test.step(level.title, async () => {
        expect(await here()).toBe(level.id); await h.tick(70); await h.solve(level); await h.tick(90);
        await expect(page.locator('#result')).toContainText('Elegant.'); await page.locator('#result button').first().tap(); await h.tick(5);
      });
    }
  }
  expect(await here()).toBe('finale'); await h.tick(400); await h.solve(levelById('finale')!, 'the stairs you planned'); await h.tick(340);
  await expect(page.locator('#ending')).toContainText('Contradiction. ∎'); await expect(page.locator('#credits')).toBeVisible({ timeout: 40_000 });
  expect(p.errors).toEqual([]);
});
