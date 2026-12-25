import type { Command, Intent, LevelData, SignKind, SimEvent, Target, WorldState } from '../contracts';
import { chalkUsed, compile, contextAction, IDLE, targetFrame, Timeline, type World } from '../sim';

/**
 * Plays a level the way a person does: walk there, look there, write, wait until something happens.
 * It only gives inputs, so `time.record()` is a real recording of the solution.
 */
export class Pilot {
  readonly time: Timeline; readonly world: World; readonly events: SimEvent[] = [];
  constructor(level: LevelData, time?: Timeline) { this.time = time ?? new Timeline(compile(level)); this.world = this.time.world; }
  get s(): WorldState { return this.time.state; }
  /** Whether something of this kind happened. */
  had(t: SimEvent['t']): boolean { return this.events.some(e => e.t === t); }
  fail(why: string): never {
    const p = this.s.player;
    throw new Error(`${this.world.level.id}: ${why} (tick ${this.s.tick}, at ${p.pos.map(n => n.toFixed(2)).join(', ')}, size ${p.scale}, gravity ${p.grav}, bodies ${JSON.stringify(Object.fromEntries(Object.entries(this.s.bodies).map(([k, b]) => [k, b.pos.map(n => +n.toFixed(2))])))})`);
  }

  tick(i: Partial<Intent> = {}): void { this.events.push(...this.time.advance({ ...IDLE, ...i })); }
  private turn(yaw: number): number { const d = this.s.player.yaw - yaw; return Math.atan2(Math.sin(d), Math.cos(d)) * this.s.player.grav; }
  wait(ticks: number): this { for (let i = 0; i < ticks && !this.s.exited; i++) this.tick(); return this; }
  until(what: (s: WorldState) => boolean, limit = 1200, i: Partial<Intent> = {}): this {
    for (let n = 0; !what(this.s); n++) { if (n > limit) this.fail(`waited too long for ${what}`); this.tick(i); }
    return this;
  }
  solid(id: string): (s: WorldState) => boolean { return s => s.mechs[id]!.active; }

  face(yaw: number): this { this.tick({ look: [this.turn(yaw), 0] }); return this; }
  /** Looks at a point on the plan. */
  toward(x: number, z: number): this { const p = this.s.player.pos; return this.face(Math.atan2(p[0] - x, p[2] - z)); }
  /** Walks to a point and stops there. With `push`, walks on until nothing gives way any more. */
  walk(x: number, z: number, o: { push?: boolean; limit?: number; stop?: (s: WorldState) => boolean } = {}): this {
    let still = 0;
    for (let n = 0; n < (o.limit ?? 900); n++) {
      if (this.s.exited || o.stop?.(this.s)) return this;
      const p = this.s.player, dx = x - p.pos[0], dz = z - p.pos[2], d = Math.hypot(dx, dz), was = [...p.pos], turns = this.events.length;
      if (d < 0.04 && Math.hypot(p.vel[0], p.vel[2]) < 0.4) return this;
      this.tick({ look: [this.turn(Math.atan2(-dx, -dz)), 0], move: [0, Math.min(1, d / (0.35 * p.scale))] });
      if (this.events.slice(turns).some(e => e.t === 'passed' && e.who === 'player')) return this;
      still = Math.hypot(this.s.player.pos[0] - was[0]!, this.s.player.pos[2] - was[2]!) < 1e-4 ? still + 1 : 0;
      if (still > 25) { if (o.push) return this; this.fail(`stuck on the way to ${x}, ${z}`); }
    }
    return this.fail(`never reached ${x}, ${z}`);
  }
  /** Holds the stick forward in one direction. */
  go(yaw: number, stop: (s: WorldState) => boolean, limit = 900): this {
    for (let n = 0; !stop(this.s) && !this.s.exited; n++) { if (n > limit) this.fail('walked on too long'); this.tick({ look: [this.turn(yaw), 0], move: [0, 1] }); }
    return this;
  }
  leave(x: number, z: number): this { this.walk(x, z, { push: true }); if (!this.s.exited) this.fail('did not get out'); return this; }

  private order(c: Command): this { this.tick({ commands: [{ t: 'freeze', on: true }] }); this.tick({ commands: [c] }); this.tick({ commands: [{ t: 'freeze', on: false }] }); return this; }
  write(kind: SignKind, ...on: Target[]): this { for (const target of on) this.order({ t: 'write', kind, target, ink: 1 }); return this; }
  sign(kind: SignKind, n = 0): number { return this.s.signs.filter(g => g.kind === kind && g.by === 'player')[n]?.id ?? this.fail(`no ${kind}`); }
  erase(id: number): this { return this.order({ t: 'erase', sign: id }); }
  move(id: number, which: 0 | 1, target: Target): this { return this.order({ t: 'move', sign: id, which, target }); }
  pick(id: string): this {
    const a = contextAction(this.world, this.s);
    if (a?.do !== 'pick' || a.id !== id) this.fail(`cannot pick up ${id}, but ${a?.do} ${a?.id}`);
    this.tick({ commands: [{ t: 'context' }] });
    return this;
  }
  drop(): this { this.tick({ commands: [{ t: 'context' }] }); if (this.s.player.holding) this.fail('cannot put it down'); return this; }
  /** The side of a thing that is turned towards the player. */
  side(id: string): Target {
    const p = this.s.player.pos, to = (face: Target): number => { const f = targetFrame(this.world, this.s, face); return f.normal.reduce((n, c, i) => n + c * (p[i]! - f.at[i]!), 0) * (f.normal[1] ? 0 : 1); };
    return (['+x', '-x', '+z', '-z'] as const).map(f => thing(id, f)).reduce((a, b) => (to(b) > to(a) ? b : a));
  }
  get chalk(): number { return chalkUsed(this.s); }
}

export const paper = (id: string, u = 0, v = 0): Target => ({ on: 'surface', id, u, v });
export const thing = (id: string, face: '+x' | '-x' | '+y' | '-y' | '+z' | '-z' = '+z', u = 0, v = 0): Target => ({ on: 'body', id, face, u, v });
