/** Two thumbs: a stick that appears where the left one lands, looking around with the right one, and taps anywhere. */
export interface TouchEvents {
  tap(x: number, y: number): void;
  /** A finger goes down in write mode or on something that can be dragged. Return true to receive its path. */
  grab(x: number, y: number): boolean;
  drag(x: number, y: number, pressure: number): void;
  release(x: number, y: number): void;
  stick(state: { x: number; y: number; dx: number; dy: number } | null): void;
  wake(): void;
}

const REACH = 56, TAP_MS = 350, TAP_PX = 12;

export class Touch {
  move: [number, number] = [0, 0];
  leftHanded = false;
  private look: [number, number] = [0, 0]; private pending: [number, number] = [0, 0];
  private stickId = -1; private lookId = -1; private grabId = -1;
  private down = new Map<number, { x: number; y: number; t: number; far: boolean }>(); private last: [number, number] = [0, 0]; private origin: [number, number] = [0, 0];
  private keys = new Set<string>();

  constructor(private readonly el: HTMLElement, private readonly on: TouchEvents) {
    el.addEventListener('pointerdown', e => this.start(e)); el.addEventListener('pointermove', e => this.moveTo(e));
    el.addEventListener('pointerup', e => this.end(e, true)); el.addEventListener('pointercancel', e => this.end(e, false));
    el.addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('keydown', e => { if (!e.ctrlKey && !e.metaKey) { this.keys.add(e.code); if (/^(Key[WASD]|Arrow)/.test(e.code)) on.wake(); } }); addEventListener('keyup', e => this.keys.delete(e.code)); addEventListener('blur', () => { this.keys.clear(); this.reset(); });
  }

  reset(): void { this.stickId = this.lookId = this.grabId = -1; this.move = [0, 0]; this.down.clear(); this.pending = [0, 0]; this.look = [0, 0]; this.on.stick(null); }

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
    this.look = [dx, dy];
    return this.look;
  }

  giveBack(l: [number, number]): void { this.pending[0] += l[0]; this.pending[1] += l[1]; }

  /** Thumbs that were already down stop walking and looking. */
  private letGo(): void { this.down.clear(); this.stickId = this.lookId = -1; this.move = [0, 0]; this.pending = [0, 0]; this.on.stick(null); }

  private start(e: PointerEvent): void {
    e.preventDefault();
    try { this.el.setPointerCapture(e.pointerId); } catch { /* a synthetic pointer */ }
    const x = e.clientX, y = e.clientY;
    if (this.grabId < 0 && this.on.grab(x, y)) { this.letGo(); this.grabId = e.pointerId; return; }
    // One finger writes. A palm or a second finger does nothing meanwhile.
    if (this.grabId >= 0) return;
    this.down.set(e.pointerId, { x, y, t: e.timeStamp, far: false });
    const left = x < innerWidth * 0.42 !== this.leftHanded;
    if (left && this.stickId < 0 && e.pointerType !== 'mouse') { this.stickId = e.pointerId; this.origin = [x, y]; }
    else if (this.lookId < 0) { this.lookId = e.pointerId; this.last = [x, y]; }
  }
  private moveTo(e: PointerEvent): void {
    const x = e.clientX, y = e.clientY;
    if (e.pointerId === this.grabId) { for (const c of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) this.on.drag(c.clientX, c.clientY, c.pressure || 0.5); return; }
    const d = this.down.get(e.pointerId);
    if (!d) return;
    if (!d.far && Math.hypot(x - d.x, y - d.y) > TAP_PX) { d.far = true; if (e.pointerId === this.stickId) this.on.wake(); }
    if (e.pointerId === this.stickId) {
      let dx = x - this.origin[0], dy = y - this.origin[1];
      const l = Math.hypot(dx, dy);
      if (l > REACH) { this.origin[0] += dx * (1 - REACH / l); this.origin[1] += dy * (1 - REACH / l); dx *= REACH / l; dy *= REACH / l; }
      const m = Math.min(1, l / REACH), dead = 0.14, s = m < dead ? 0 : Math.min(1, ((m - dead) / (0.8 - dead))) / Math.max(m, 1e-6);
      this.move = [(dx / REACH) * s, (-dy / REACH) * s];
      if (d.far) this.on.stick({ x: this.origin[0], y: this.origin[1], dx, dy });
    } else if (e.pointerId === this.lookId) { this.pending[0] += x - this.last[0]; this.pending[1] += y - this.last[1]; this.last = [x, y]; }
  }
  private end(e: PointerEvent, ok: boolean): void {
    if (e.pointerId === this.grabId) { this.grabId = -1; this.on.release(e.clientX, e.clientY); return; }
    const d = this.down.get(e.pointerId); this.down.delete(e.pointerId);
    if (e.pointerId === this.stickId) { this.stickId = -1; this.move = [0, 0]; this.on.stick(null); }
    if (e.pointerId === this.lookId) this.lookId = -1;
    if (d && ok && !d.far && e.timeStamp - d.t < TAP_MS) this.on.tap(e.clientX, e.clientY);
  }
}
