import { expect, type CDPSession, type Page } from '@playwright/test';
import type { LevelData, SignKind, SignState, Target, V3, WorldState } from '../src/contracts';
import { Pilot } from '../src/content/pilot';
import { SOLUTIONS } from '../src/content/solutions';
import { WALK } from './kit';
import { compile, pageSize, pick, start, targetFrame, Timeline, type World } from '../src/sim';

interface Mark { kind: SignKind; on: string }
type Step =
  | { do: 'wait'; ticks: number } | { do: 'until'; what: (s: WorldState) => boolean } | { do: 'face'; yaw: number } | { do: 'toward'; x: number; z: number }
  | { do: 'walk'; x: number; z: number; push: boolean; stop?: ((s: WorldState) => boolean) | undefined } | { do: 'go'; yaw: number; stop: (s: WorldState) => boolean }
  | { do: 'write'; kind: SignKind; on: Target } | { do: 'erase'; sign: Mark } | { do: 'move'; sign: Mark; which: 0 | 1; to: Target } | { do: 'context' };

/** Plays a solution in the simulation and writes down what was asked for, so that fingers can do the same. */
class Dictation extends Pilot {
  readonly steps: Step[] = []; private deep = 0;
  private note(s: Step, f: () => void): this { if (!this.deep) this.steps.push(s); this.deep++; try { f(); } finally { this.deep--; } return this; }
  private mark(id: number): Mark { const g = this.s.signs.find(x => x.id === id)!; return { kind: g.kind, on: g.a.id }; }
  override wait(ticks: number): this { return this.note({ do: 'wait', ticks }, () => super.wait(ticks)); }
  override until(what: (s: WorldState) => boolean, limit = 1200, i = {}): this { return this.note({ do: 'until', what }, () => super.until(what, limit, i)); }
  override face(yaw: number): this { return this.note({ do: 'face', yaw }, () => super.face(yaw)); }
  override toward(x: number, z: number): this { return this.note({ do: 'toward', x, z }, () => super.toward(x, z)); }
  override walk(x: number, z: number, o: { push?: boolean; limit?: number; stop?: (s: WorldState) => boolean } = {}): this { return this.note({ do: 'walk', x, z, push: !!o.push, stop: o.stop }, () => super.walk(x, z, o)); }
  override go(yaw: number, stop: (s: WorldState) => boolean, limit = 900): this { return this.note({ do: 'go', yaw, stop }, () => super.go(yaw, stop, limit)); }
  override write(kind: SignKind, ...on: Target[]): this { for (const t of on) this.note({ do: 'write', kind, on: t }, () => super.write(kind, t)); return this; }
  override erase(id: number): this { return this.note({ do: 'erase', sign: this.mark(id) }, () => super.erase(id)); }
  override move(id: number, which: 0 | 1, to: Target): this { return this.note({ do: 'move', sign: this.mark(id), which, to }, () => super.move(id, which, to)); }
  override pick(id: string): this { return this.note({ do: 'context' }, () => super.pick(id)); }
  override drop(): this { return this.note({ do: 'context' }, () => super.drop()); }
}

/** Two thumbs. Everything goes through real touches on the screen; the test only holds the clock, so that a slow machine plays the same. */
export class Hands {
  private world!: World; private thumbs = new Map<number, [number, number]>(); solved: string[] = [];
  private constructor(readonly page: Page, private readonly cdp: CDPSession) {}
  static async on(page: Page): Promise<Hands> { const h = new Hands(page, await page.context().newCDPSession(page)); await page.evaluate(() => { window.krijt!.held = true; }); return h; }

  private moved = false;
  /** Lets time run. The browser hands out moving fingers once per frame, so after a move it first waits for one. */
  tick(n: number): Promise<WorldState> { const wait = this.moved; this.moved = false; return this.page.evaluate(async ([n, wait]) => { if (wait) await new Promise(r => requestAnimationFrame(r)); const g = window.krijt!; for (let i = 0; i < n; i++) g.advance(1000 / 60 + 1e-6, false); return g.state; }, [n, wait] as const); }
  private touch(type: 'touchStart' | 'touchMove' | 'touchEnd'): Promise<unknown> { return this.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...this.thumbs].map(([id, [x, y]]) => ({ id, x, y })) }); }
  private async down(id: number, x: number, y: number): Promise<void> { this.thumbs.set(id, [x, y]); await this.touch('touchStart'); }
  private async to(id: number, x: number, y: number): Promise<void> { this.thumbs.set(id, [x, y]); await this.touch('touchMove'); this.moved = true; }
  private async up(id: number): Promise<void> { this.thumbs.delete(id); await this.touch('touchEnd'); }

  /** A place for the right thumb where it does not lie on a sign, because that would drag the sign. */
  private async bare(s: WorldState): Promise<[number, number]> {
    const spots: [number, number][] = [[620, 206], [560, 206], [680, 206], [620, 166], [620, 246], [560, 246], [680, 166]];
    const rays = await this.page.evaluate(q => q.map(([x, y]) => window.krijt!.view.ray(x, y)), spots);
    return spots.find((_, i) => { const p = pick(this.world, s, rays[i]!.o, rays[i]!.d); return p?.kind !== 'target' || p.sign === null; }) ?? spots[0]!;
  }
  /** Swipes beside the sticks until the view points there. */
  async aim(yaw: number, pitch = 0): Promise<WorldState> {
    let s = await this.tick(1); const k = 2.6 * (await this.page.evaluate(() => window.krijt!.save.settings.sensitivity)) / 915, lim = (n: number, m: number): number => Math.max(-m, Math.min(m, n));
    for (let i = 0; i < 30; i++) {
      const p = s.player, a = Math.atan2(Math.sin(yaw - p.yaw), Math.cos(yaw - p.yaw)), b = lim(pitch, 1.49) - p.pitch;
      if (Math.abs(a) < 0.006 && Math.abs(b) < 0.006) return s;
      // First well away and back, or a small correction would be a tap.
      const [x, y] = await this.bare(s), w = lim((-a * p.grav) / k, 210), h = lim(-b / k, 170); await this.down(2, x, y); await this.to(2, x + Math.sign(w || 1) * 30, y); await this.to(2, x + w, y + h); s = await this.tick(12); await this.up(2);
    }
    throw new Error(`cannot look at ${yaw}, ${pitch}`);
  }
  private async lookAt(at: V3): Promise<void> {
    // Twice, because the eye moves when the head turns after a doorway.
    for (let i = 0; i < 2; i++) { const eye = await this.page.evaluate(() => { const m = window.krijt!.view.camera.matrixWorld.elements; return [m[12]!, m[13]!, m[14]!, window.krijt!.state.player.grav]; }), d = [at[0] - eye[0]!, at[1] - eye[1]!, at[2] - eye[2]!] as const; await this.aim(Math.atan2(-d[0], -d[2]), Math.asin(d[1] / Math.hypot(...d)) * eye[3]!); }
  }
  private eye(): Promise<V3> { return this.page.evaluate(() => window.krijt!.view.camera.position.toArray() as [number, number, number]); }
  /** Where a place in the room is on the screen, or null when it is behind you. */
  private onScreen(at: V3): Promise<[number, number] | null> {
    return this.page.evaluate(p => { const c = window.krijt!.view.camera, m = c.matrixWorldInverse.elements, q = c.projectionMatrix.elements, e = (i: number): number => m[i]! * p[0]! + m[i + 4]! * p[1]! + m[i + 8]! * p[2]! + m[i + 12]!, z = e(2); return z > -0.05 ? null : [((e(0) * q[0]!) / -z + 1) * 0.5 * innerWidth, (1 - (e(1) * q[5]!) / -z) * 0.5 * innerHeight] as [number, number]; }, at as number[]);
  }
  private async tapAt(x: number, y: number): Promise<void> { this.thumbs.set(3, [x, y]); const a = this.touch('touchStart'); this.thumbs.delete(3); await Promise.all([a, this.touch('touchEnd')]); }
  private async button(id: string): Promise<void> { const b = (await this.page.locator(id).boundingBox())!; await this.tapAt(b.x + b.width / 2, b.y + b.height / 2); }
  async frozen(on: boolean): Promise<void> { for (let i = 0; i < 3 && (await this.tick(1)).frozen !== on; i++) { await this.button('#freeze'); await this.tick(2); } expect((await this.tick(1)).frozen).toBe(on); }

  private async write(kind: SignKind, on: Target): Promise<void> {
    const count = (s: WorldState): number => s.signs.reduce((n, g) => n + (g.b ? 2 : 1), 0), before = count(await this.tick(1));
    // The nearest free paper: not on a sign that is already there, and not in an open doorway.
    const now = await this.tick(1), [hu, hv] = pageSize(this.world, on), eye = await this.eye(), free = (t: Target): boolean => { const d = targetFrame(this.world, now, t).at.map((n, i) => n - eye[i]!), l = Math.hypot(...d), p = pick(this.world, now, eye, d.map(n => n / l) as V3); return p?.kind === 'target' && p.target.id === t.id && p.sign === null; };
    const spots = [on, ...[-0.8, -0.5, -0.25, 0, 0.25, 0.5, 0.8].flatMap(u => [-0.8, -0.5, -0.25, 0, 0.25, 0.5, 0.8].map(v => ({ ...on, u: u * hu, v: v * hv })))].filter(free).sort((a, b) => Math.hypot(a.u - on.u, a.v - on.v) - Math.hypot(b.u - on.u, b.v - on.v));
    if (!spots.length) throw new Error(`cannot see ${on.id}`); on = spots[0]!;
    await this.lookAt(targetFrame(this.world, now, on).at); await this.tapAt(457, 206); await this.tick(40);
    if (await this.page.locator('#pageui.hidden').count()) throw new Error(`no page opens for ${kind} on ${on.id}`);
    const line = async (a: [number, number], b: [number, number]): Promise<void> => { await this.down(1, ...a); for (let i = 1; i <= 8; i++) await this.to(1, a[0] + ((b[0] - a[0]) * i) / 8, a[1] + ((b[1] - a[1]) * i) / 8 + Math.sin(i)); await this.up(1); await this.tick(3); };
    if (kind === 'minus') await line([385, 206], [530, 204]); else if (kind === 'equals') { await line([385, 186], [530, 184]); await line([387, 228], [532, 227]); } else { await line([412, 162], [504, 250]); await line([505, 160], [410, 252]); }
    const s = await this.tick(60); if (count(s) !== before + 1) throw new Error(`${kind} on ${on.id} was not written: ${await this.page.locator('#say').textContent()}`);
  }
  private find(s: WorldState, m: Mark): SignState { const g = s.signs.find(x => x.kind === m.kind && x.a.id === m.on); if (!g) throw new Error(`no ${m.kind} on ${m.on}`); return g; }
  private async erase(m: Mark): Promise<void> {
    const s = await this.tick(1), g = this.find(s, m), eye = await this.eye();
    const ends = [g.a, ...(g.b ? [g.b] : [])].map(t => targetFrame(this.world, s, t).at).sort((a, b) => Math.hypot(...a.map((n, i) => n - eye[i]!)) - Math.hypot(...b.map((n, i) => n - eye[i]!)));
    for (const at of ends) { await this.lookAt(at); await this.tapAt(457, 206); if (!(await this.tick(3)).signs.some(x => x.id === g.id)) return; if (!(await this.page.locator('#pageui.hidden').count())) { await this.page.locator('#back').tap(); await this.tick(3); } }
    throw new Error(`cannot erase ${m.kind} on ${m.on}`);
  }
  /** Drags a sign when both places are in view, and otherwise wipes it and writes it again. */
  private async move(m: Mark, which: 0 | 1, to: Target): Promise<void> {
    const s = await this.tick(1), g = this.find(s, m), a = targetFrame(this.world, s, which ? g.b! : g.a).at, b = targetFrame(this.world, s, to).at, ok = (p: [number, number] | null): p is [number, number] => !!p && p[0] > 60 && p[0] < 740 && p[1] > 25 && p[1] < (p[0] > 180 ? 385 : 180);
    const eye = await this.eye(), dir = (p: V3): V3 => { const d = p.map((n, i) => n - eye[i]!), l = Math.hypot(...d); return d.map(n => n / l) as V3; }, da = dir(a), db = dir(b);
    await this.lookAt(eye.map((n, i) => n + da[i]! + db[i]!) as V3);
    const p = await this.onScreen(a), q = await this.onScreen(b);
    if (ok(p) && ok(q)) {
      await this.down(1, ...p); for (let i = 1; i <= 10; i++) { await this.to(1, p[0] + ((q[0] - p[0]) * i) / 10, p[1] + ((q[1] - p[1]) * i) / 10); await this.tick(1); } await this.touch('touchMove'); this.moved = true; await this.tick(1); await this.up(1);
      const now = (await this.tick(2)).signs.find(x => x.id === g.id); if ((which ? now?.b : now?.a)?.id === to.id) return;
    }
    const all = [which === 0 ? to : g.a, ...(g.b ? [which === 1 ? to : g.b] : [])]; await this.erase(this.find(await this.tick(1), m) && m); for (const t of all) await this.write(m.kind, t);
  }

  private async walk(x: number, z: number, push: boolean, stop?: (s: WorldState) => boolean): Promise<void> {
    let s = await this.tick(1); const from = s.player.pos; if (Math.hypot(x - from[0], z - from[2]) > 0.1) s = await this.aim(Math.atan2(from[0] - x, from[2] - z));
    const [cx, cy] = WALK; await this.down(1, cx, cy); let still = 0, turned = false;
    try {
      for (let n = 0; n < 700; n++) {
        if (s.exited || stop?.(s)) return;
        const p = s.player, dx = x - p.pos[0], dz = z - p.pos[2], d = Math.hypot(dx, dz); if (d < 0.05 && Math.hypot(p.vel[0], p.vel[2]) < 0.4) return;
        // Once more in the right direction, for a long walk or after an edge has pushed you aside.
        const off = Math.atan2(Math.sin(Math.atan2(-dx, -dz) - p.yaw), Math.cos(Math.atan2(-dx, -dz) - p.yaw)); if (!turned && d > 0.8 && Math.abs(off) > 0.12) { turned = true; await this.to(1, cx, cy); await this.up(1); await this.aim(Math.atan2(-dx, -dz)); await this.down(1, cx, cy); }
        const f = (-Math.sin(p.yaw) * dx - Math.cos(p.yaw) * dz) / d, r = (Math.cos(p.yaw) * dx - Math.sin(p.yaw) * dz) * p.grav / d, m = (0.14 + 0.66 * Math.min(1, d / (0.3 * p.scale))) * 56;
        await this.to(1, cx + r * m, cy - f * m); const was = p.pos; s = await this.tick(d < 0.5 * p.scale ? 1 : 3);
        const went = Math.hypot(s.player.pos[0] - was[0], s.player.pos[2] - was[2], s.player.scale !== p.scale || s.player.grav !== p.grav ? 9 : 0); if (went > 0.9 * Math.max(1, p.scale)) return;
        still = went < 2e-4 ? still + 1 : 0; if (still > 12) { if (push) return; throw new Error(`stuck on the way to ${x}, ${z}, at ${s.player.pos.map(n => n.toFixed(2)).join(', ')}`); }
      }
      throw new Error(`never reached ${x}, ${z}`);
    } finally { await this.up(1); await this.tick(1); }
  }
  private async go(yaw: number, stop: (s: WorldState) => boolean): Promise<void> {
    let s = await this.aim(yaw); await this.down(1, ...WALK); await this.to(1, WALK[0], WALK[1] - 45);
    for (let n = 0; !stop(s) && !s.exited; n++) { if (n > 900) throw new Error('walked on too long'); s = await this.tick(1); const off = Math.atan2(Math.sin(yaw - s.player.yaw), Math.cos(yaw - s.player.yaw)) * s.player.grav; await this.to(1, WALK[0] - Math.sin(off) * 45, WALK[1] - Math.cos(off) * 45); }
    await this.up(1); await this.tick(1);
  }

  /** Walks backwards, looking away, until a door is behind you. */
  async backwards(yaw: number): Promise<void> {
    await this.aim(yaw); await this.down(1, ...WALK); await this.to(1, WALK[0], WALK[1] + 50); let s = await this.tick(3);
    for (let n = 0; !s.exited; n++) { if (n > 500) throw new Error('no door behind you'); s = await this.tick(4); }
    await this.up(1);
  }
  async path(level: LevelData, ...at: [number, number][]): Promise<void> { this.room(level); await this.frozen(false); for (const [x, z] of at) await this.walk(x, z, true); if (!(await this.tick(1)).exited) throw new Error(`${level.id}: did not get out, at ${(await this.tick(1)).player.pos}`); }
  /** Takes over a room that is on the screen. */
  room(level: LevelData): void { this.world = compile(level); }
  async do(q: Step): Promise<void> {
    if (q.do === 'write' || q.do === 'erase' || q.do === 'move') { await this.frozen(true); if (q.do === 'write') await this.write(q.kind, q.on); else if (q.do === 'erase') await this.erase(q.sign); else await this.move(q.sign, q.which, q.to); return; }
    await this.frozen(false);
    switch (q.do) {
      case 'wait': await this.tick(q.ticks); break;
      case 'until': { let s = await this.tick(1); for (let n = 0; !q.what(s); n++) { if (n > 1500) throw new Error(`waited too long for ${q.what}`); s = await this.tick(1); } break; }
      case 'face': await this.aim(q.yaw); break;
      case 'toward': { const p = (await this.tick(1)).player.pos; await this.aim(Math.atan2(p[0] - q.x, p[2] - q.z)); break; }
      case 'walk': await this.walk(q.x, q.z, q.push, q.stop); break;
      case 'go': await this.go(q.yaw, q.stop); break;
      case 'context': { const was = (await this.tick(1)).player.holding; for (let i = 0; i < 3 && (await this.tick(2)).player.holding === was; i++) await this.button('#context'); expect((await this.tick(1)).player.holding).not.toBe(was); break; }
    }
  }
  /** With SHOTS=<folder>, a picture after every step, to look at. */
  async picture(name: string): Promise<void> {
    if (!process.env.SHOTS) return;
    await this.page.evaluate(() => { const g = window.krijt!; g.view.page = 0; g.advance(1000 / 60); }); await this.page.screenshot({ path: `${process.env.SHOTS}/${name}.jpg`, type: 'jpeg', quality: 80 });
  }
  /** Plays the reference solution of this room. */
  async solve(level: LevelData, name?: string): Promise<void> {
    this.room(level); const sol = SOLUTIONS.find(x => x.level === level.id && (!name || x.name === name))!, d = new Dictation(level, new Timeline(compile(level), start(compile(level), this.solved))); sol.play(d);
    for (const [i, q] of d.steps.entries()) {
      try { await this.do(q); await this.picture(`${level.id}-${String(i).padStart(2, '0')}`); } catch (e) { const s = await this.tick(0); await this.page.evaluate(() => { window.krijt!.advance(1); window.krijt!.view.page = 0; window.krijt!.advance(1); }); throw new Error(`${level.id}, step ${i} ${JSON.stringify(q)}: ${(e as Error).message}\nplayer ${JSON.stringify(s.player)}\nbodies ${JSON.stringify(Object.fromEntries(Object.entries(s.bodies).map(([k, b]) => [k, b.pos.map(n => +n.toFixed(2))])))}\nsigns ${s.signs.map(g => [g.a, g.b].map(t => t && `${t.id} ${t.u.toFixed(2)} ${t.v.toFixed(2)}`).join(' ') + ' ' + g.kind).join('; ')}`); }
    }
    if (!(await this.tick(1)).exited) throw new Error(`${level.id}: did not get out`);
    this.solved.push(level.id);
  }
}
