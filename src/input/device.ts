/** Small favours from the phone. All of them may be missing or refused, and the game works without them. */

/** Fills the screen and turns it on its side, when the game runs in a browser tab on a touch screen. */
export async function fillScreen(): Promise<void> {
  if (!matchMedia('(pointer: coarse)').matches || matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || document.fullscreenElement) return;
  try { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await (screen.orientation as unknown as { lock?(o: string): Promise<void> }).lock?.('landscape'); } catch { /* refused */ }
}

/** Thinking takes longer than a phone keeps its screen on. */
export class Awake {
  private lock: WakeLockSentinel | null = null; private want = false;
  constructor() { document.addEventListener('visibilitychange', () => { if (!document.hidden && this.want) void this.ask(); }); }
  on(): void { this.want = true; void this.ask(); }
  private async ask(): Promise<void> { if (this.lock && !this.lock.released) return; try { this.lock = (await navigator.wakeLock?.request('screen')) ?? null; } catch { /* low battery */ } }
}

type InstallEvent = Event & { prompt(): Promise<unknown>; userChoice: Promise<{ outcome: string }> };
/** Holds on to the browser's offer to install the game until the player asks for it in the menu. */
export class Install {
  private offer: InstallEvent | null = null;
  constructor() { addEventListener('beforeinstallprompt', e => { e.preventDefault(); this.offer = e as InstallEvent; }); addEventListener('appinstalled', () => { this.offer = null; }); }
  get ready(): boolean { return !!this.offer; }
  async ask(): Promise<boolean> { const o = this.offer; if (!o) return false; this.offer = null; try { await o.prompt(); return (await o.userChoice).outcome === 'accepted'; } catch { return false; } }
}
/** The whole game is stored on this device. */
export const storedOffline = (): boolean => !!navigator.serviceWorker?.controller;
