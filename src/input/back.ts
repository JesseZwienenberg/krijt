/**
 * The back button of the phone. It first closes what is open, then opens the menu, and only leaves the game from there.
 * `onBack` returns true when it did something and the game should stay.
 */
export class Back {
  constructor(onBack: () => boolean) { addEventListener('popstate', () => { if (onBack()) this.arm(); }); }
  /** Needs a touch first: browsers skip history entries that were made without one. */
  arm(): void { try { if ((history.state as { krijt?: number } | null)?.krijt !== 1) history.pushState({ krijt: 1 }, ''); } catch { /* not allowed here: back simply leaves */ } }
}
