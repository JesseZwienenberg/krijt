import { expect, type CDPSession, type Page } from '@playwright/test';

/** The middles of the two sticks on the screen of the tests, 915 by 412. */
export const WALK = [84, 336] as const, LOOK = [831, 336] as const;

/** Plays with real touches only. `?debug&r=` lowers the resolution, because the test machine has no graphics card. */
export class Player {
  errors: string[] = [];
  private constructor(readonly page: Page, private readonly cdp: CDPSession) {}
  static async open(page: Page, query = '&level=r1-wardrobe'): Promise<Player> {
    const p = new Player(page, await page.context().newCDPSession(page));
    if (process.env.SLOW) await p.cdp.send('Emulation.setCPUThrottlingRate', { rate: +process.env.SLOW });
    page.on('console', m => { if (m.type() === 'error') p.errors.push(m.text()); }); page.on('pageerror', e => p.errors.push(String(e)));
    await page.goto(`./?debug&r=${process.env.R ?? 0.35}${query}`); await expect(page.locator('#start')).toBeVisible();
    return p;
  }
  private send(type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: { x: number; y: number; id: number }[]): Promise<unknown> { return this.cdp.send('Input.dispatchTouchEvent', { type, touchPoints }); }
  /** Both events at once: waiting for a slow frame in between would turn the tap into a long press. */
  async tap(x: number, y: number): Promise<void> { await Promise.all([this.send('touchStart', [{ x, y, id: 1 }]), this.send('touchEnd', [])]); }
  async stroke(from: [number, number], to: [number, number], steps = 14): Promise<void> {
    await this.send('touchStart', [{ x: from[0], y: from[1], id: 1 }]);
    for (let i = 1; i <= steps; i++) await this.send('touchMove', [{ x: from[0] + ((to[0] - from[0]) * i) / steps, y: from[1] + ((to[1] - from[1]) * i) / steps + Math.sin(i) * 1.5, id: 1 }]);
    await this.send('touchEnd', []);
  }
  /** Holds the walk stick until `until` is true. */
  async walk(dx: number, dy: number, until: () => Promise<boolean>): Promise<void> {
    await this.send('touchStart', [{ x: WALK[0], y: WALK[1], id: 2 }]); await this.send('touchMove', [{ x: WALK[0] + dx / 2, y: WALK[1] + dy / 2, id: 2 }]); await this.send('touchMove', [{ x: WALK[0] + dx, y: WALK[1] + dy, id: 2 }]);
    await expect.poll(until, { timeout: 90_000, intervals: [100] }).toBe(true);
    await this.send('touchEnd', []);
  }
  /** Holds the look stick aside until `until` is true. */
  async turn(dx: number, dy: number, until: () => Promise<boolean>): Promise<void> {
    await this.send('touchStart', [{ x: LOOK[0], y: LOOK[1], id: 3 }]); await this.send('touchMove', [{ x: LOOK[0] + dx, y: LOOK[1] + dy, id: 3 }]);
    await expect.poll(until, { timeout: 60_000, intervals: [50] }).toBe(true); await this.send('touchEnd', []);
  }
  start(): Promise<void> { return this.page.locator('#start').tap(); }
  signs(): Promise<number> { return this.page.evaluate(() => window.krijt!.state.signs.length); }
  solved(): Promise<boolean> { return this.page.evaluate(() => window.krijt!.state.solvedAt !== null); }
  where(): Promise<number[]> { return this.page.evaluate(() => [...window.krijt!.state.player.pos]); }
}
