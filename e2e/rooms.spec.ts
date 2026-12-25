import { expect, test } from '@playwright/test';
import { LEVELS, levelById } from '../src/content';
import { Hands } from './hands';
import { Player } from './kit';

/** Every room on its own, with two thumbs. */
for (const level of [...LEVELS, levelById('finale')!]) test(`${level.title} by touch`, async ({ page }) => {
  const p = await Player.open(page, `&level=${level.id}`); await p.start(); const h = await Hands.on(page); await h.tick(70);
  await h.solve(level); await h.tick(level.room ? 90 : 340);
  if (level.room) await expect(page.locator('#result')).toContainText('Elegant.'); else await expect(page.locator('#ending')).toBeVisible();
  expect(p.errors).toEqual([]);
});
