export type Stick = 'walk' | 'look';
/** Two sticks in the bottom corners: one walks, the other turns for as long as you hold it aside. Beside them a swipe looks around too, and a tap is a tap. */
export interface TouchEvents {
  tap(x: number, y: number): void;
  /** A finger goes down in write mode or on something that can be dragged. Return true to receive its path. */
  grab(x: number, y: number): boolean;
  drag(x: number, y: number, pressure: number): void;
  release(x: number, y: number): void;
  /** Where the middles of the sticks are, or null when there are none to hold. */
  sticks(): Record<Stick, { x: number; y: number }> | null;
  /** The knob is this far from the middle, in pixels. */
  stick(which: Stick, dx: number, dy: number): void;
  wake(): void;
}

const REACH = 56, TAP_MS = 350, TAP_PX = 12;
/** A thumb this close to the middle has the stick, also when it lands just beside the ring. */
const ZONE = 86, DEAD = 0.14;
/** Radians per second with the stick all the way to the side, or up and down. */
const TURN = 2.3, TILT = 1.5;

export class Touch {
  move: [number, number] = [0, 0];
  private look: [number, number] = [0, 0]; private pending: [number, number] = [0, 0];
  private held: Record<Stick, { id: number; x: number; y: number; woke: boolean } | null> = { walk: null, look: null }; private aim: [number, number] = [0, 0]; private turning: [number, number] = [0, 0]; private lookId = -1; private grabId = -1;
  private down = new Map<number, { x: number; y: number; t: number; far: boolean }>(); private last: [number, number] = [0, 0];
  private keys = new Set<string>();

  constructor(private readonly el: HTMLElement, private readonly on: TouchEvents) {
    el.addEventListener('pointerdown', e => this.start(e)); el.addEventListener('pointermove', e => this.moveTo(e));
    el.addEventListener('pointerup', e => this.end(e, true)); el.addEventListener('pointercancel', e => this.end(e, false));
    el.addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('keydown', e => { if (!e.ctrlKey && !e.metaKey) { this.keys.add(e.code); if (/^(Key[WASD]|Arrow)/.test(e.code)) on.wake(); } }); addEventListener('keyup', e => this.keys.delete(e.code)); addEventListener('blur', () => { this.keys.clear(); this.reset(); });
  }

  reset(): void { this.grabId = -1; this.letGo(); this.look = [0, 0]; }

  /** The stick or the keyboard, right and forward. */
  walk(): [number, number] {
    const k = this.keys, x = +(k.has('KeyD') || k.has('ArrowRight')) - +(k.has('KeyA') || k.has('ArrowLeft')), y = +(k.has('KeyW') || k.has('ArrowUp')) - +(k.has('KeyS') || k.has('ArrowDown'));
    return x || y ? [x, y] : this.move;
  }
  /** Pixels looked since the last call, smoothed a little. */
  takeLook(dt = 1 / 60): [number, number] {
    // The same smoothness at every frame rate: about 20 ms behind the finger.
    const k = 1 - Math.exp(-dt * 48), dx = this.pending[0] * k, dy = this.pending[1] * k;
    this.pending[0] -= dx; this.pending[1] -= dy;
    if (Math.abs(this.pending[0]) + Math.abs(this.pending[1]) < 0.02) this.pending = [0, 0];
    // The look stick, in pixels of a swipe, so that the look speed counts for both. It gets going and stops within a tenth of a second.
    const e = 1 - Math.exp(-dt * 22), px = (Math.max(innerWidth, 420) / 2.6) * dt; for (const i of [0, 1] as const) { this.turning[i] += (this.aim[i] - this.turning[i]) * e; if (!this.aim[i] && Math.abs(this.turning[i]) < 0.004) this.turning[i] = 0; }
    this.look = [dx + this.turning[0] * TURN * px, dy + this.turning[1] * TILT * px];
    return this.look;
  }

  giveBack(l: [number, number]): void { this.pending[0] += l[0]; this.pending[1] += l[1]; }

  /** Thumbs that were already down stop walking and looking. */
  private letGo(): void { this.down.clear(); this.lookId = -1; this.pending = [0, 0]; this.turning = [0, 0]; this.release('walk'); this.release('look'); }
  private release(w: Stick): void { this.held[w] = null; if (w === 'walk') this.move = [0, 0]; else this.aim = [0, 0]; this.on.stick(w, 0, 0); }
  /** The thumb on a stick is here now. */
  private hold(w: Stick, x: number, y: number): void {
    const h = this.held[w]!; let dx = x - h.x, dy = y - h.y; const l = Math.hypot(dx, dy); if (l > REACH) { dx *= REACH / l; dy *= REACH / l; }
    const m = Math.min(1, l / REACH), on = m > DEAD; this.on.stick(w, dx, dy);
    if (w === 'walk') { const s = on ? Math.min(1, (m - DEAD) / (0.8 - DEAD)) / m : 0; this.move = [(dx / REACH) * s, (-dy / REACH) * s]; if (on && !h.woke) { h.woke = true; this.on.wake(); } }
    // Slow near the middle, to aim with. A stick held to the side does not drift up or down.
    else { const f = (n: number): number => { const a = Math.max(0, Math.abs(n) / REACH - DEAD) / (1 - DEAD); return Math.sign(n) * a ** 1.7; }; this.aim = [f(dx), f(dy)]; }
  }

  private start(e: PointerEvent): void {
    e.preventDefault();
    try { this.el.setPointerCapture(e.pointerId); } catch { /* a synthetic pointer */ }
    const x = e.clientX, y = e.clientY;
    const at = this.grabId < 0 ? this.on.sticks() : null;
    if (at) for (const w of ['walk', 'look'] as const) if (!this.held[w] && Math.hypot(x - at[w].x, y - at[w].y) < ZONE) { this.held[w] = { id: e.pointerId, ...at[w], woke: false }; this.hold(w, x, y); return; }
    if (this.grabId < 0 && this.on.grab(x, y)) { this.letGo(); this.grabId = e.pointerId; return; }
    // One finger writes. A palm or a second finger does nothing meanwhile.
    if (this.grabId >= 0) return;
    this.down.set(e.pointerId, { x, y, t: e.timeStamp, far: false });
    if (this.lookId < 0) { this.lookId = e.pointerId; this.last = [x, y]; }
  }
  private moveTo(e: PointerEvent): void {
    const x = e.clientX, y = e.clientY;
    if (e.pointerId === this.grabId) { for (const c of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) this.on.drag(c.clientX, c.clientY, c.pressure || 0.5); return; }
    for (const w of ['walk', 'look'] as const) if (this.held[w]?.id === e.pointerId) { this.hold(w, x, y); return; }
    const d = this.down.get(e.pointerId);
    if (!d) return;
    if (!d.far && Math.hypot(x - d.x, y - d.y) > TAP_PX) d.far = true;
    if (e.pointerId === this.lookId) { this.pending[0] += x - this.last[0]; this.pending[1] += y - this.last[1]; this.last = [x, y]; }
  }
  private end(e: PointerEvent, ok: boolean): void {
    if (e.pointerId === this.grabId) { this.grabId = -1; this.on.release(e.clientX, e.clientY); return; }
    for (const w of ['walk', 'look'] as const) if (this.held[w]?.id === e.pointerId) { this.release(w); return; }
    const d = this.down.get(e.pointerId); this.down.delete(e.pointerId);
    if (e.pointerId === this.lookId) this.lookId = -1;
    if (d && ok && !d.far && e.timeStamp - d.t < TAP_MS) this.on.tap(e.clientX, e.clientY);
  }
}
