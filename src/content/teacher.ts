import { PLAYER, type LevelData, type SimEvent, type V3, type WorldState } from '../contracts';
import { bodyGrav, bodyMass, joinedMass, type World } from '../sim';
import { LINES, type LineKey } from './lines';
import { Pilot } from './pilot';
import { SOLUTIONS } from './solutions';

/**
 * Watches what the player does and now and then has something to say about it. Give it every tick, with its events.
 * It never changes anything. The caller shows the line; most lines come once per visit, and never two within `REST` seconds.
 */
const REST = 9, S = 60;
/** Answers to something the player just tried. These come every time, one line after the other, and do not wait. */
const ALWAYS = new Set<LineKey>(['cat', 'mixed', 'sameTarget', 'sameSign', 'noRoom', 'tooBig', 'notYours', 'pairLimit', 'noPaper', 'bent']);
/** True in every room, so once per sitting is enough. */
const ONCE = new Set<LineKey>(['carry', 'held', 'linked', 'firstDoor', 'crateThrough', 'dropped', 'roof', 'bump', 'ceiling', 'idleSign', 'bigCrate']);
/** Too good to miss: these do not wait for the last line to fade. */
const BIG = new Set<LineKey>(['smash', 'smashYou', 'liftOff', 'beamDone', 'keyDone', 'oneTooMany']);
const WHY: Partial<Record<Extract<SimEvent, { t: 'refused' }>['why'], LineKey>> = { 'mixed-pair': 'mixed', 'same-target': 'sameTarget', 'same-sign': 'sameSign', 'no-room': 'noRoom', 'too-big': 'tooBig', 'not-yours': 'notYours', 'pair-limit': 'pairLimit', 'no-chalk': 'noChalk' };

/** Which signs have been on which things. */
const ways = (s: WorldState, out: Set<string>): void => { for (const g of s.signs) if (g.by === 'player' && (g.b || g.kind !== 'equals')) out.add(`${g.kind} ${[g.a.id, g.b?.id ?? ''].sort().join(' ')}`); };

export class Teacher {
  private told = new Map<LineKey, number>(); private next = 0; private ticks = 0;
  private air = 0; private shot = 0; private pair = 0; private still = 0; private pushed = 0; private passes: number[] = []; private erased = 0; private shy = 0; private count = new Map<string, number>(); private falls = new Map<string, number>();
  private pokes = 0; private way = new Set<string>();

  /** A new visit to a room. */
  enter(): void { for (const k of [...this.told.keys()]) if (!ONCE.has(k)) this.told.delete(k); this.next = this.ticks = this.air = this.still = this.pushed = this.erased = this.shy = 0; this.passes = []; this.count.clear(); this.falls.clear(); this.way.clear(); }

  /** One line, or null when it was said before or something was said just now. */
  say(k: LineKey): string | null {
    const n = this.told.get(k) ?? 0, always = ALWAYS.has(k);
    if (!always && (n > 0 || (this.ticks < this.next && !BIG.has(k)))) return null;
    this.told.set(k, n + 1); this.next = this.ticks + REST * S;
    return LINES[k][n % LINES[k].length]!;
  }

  /** A tap on something that takes no chalk. */
  tapped(w: World, at: V3): string | null {
    if (w.level.dressing.some(d => d.p === 'classdoor' && d.o?.open === false && d.o.glyph && Math.hypot(d.at[0] - at[0], d.at[2] - at[2]) < 0.8 && at[1] < 2.9)) return this.say('locked');
    return ++this.pokes % 4 === 3 ? this.say('noPaper') : null;
  }

  /** What to write under a solved puzzle. Someone who never did a thing that the reference does has found their own way. */
  grade(level: LevelData, used: number): string {
    const sol = SOLUTIONS.find(q => q.level === level.id);
    if (sol) {
      const p = new Pilot(level), way = new Set<string>(), tick = p.tick.bind(p);
      p.tick = i => { tick(i); ways(p.s, way); };
      sol.play(p);
      if ([...way].some(k => !this.way.has(k))) return LINES.own[0];
    }
    return used <= level.record ? LINES.elegant[0] : LINES.sloppy[0];
  }

  /** After a rewind of this many ticks. */
  rewound(ticks: number): string | null { this.air = this.still = this.pushed = 0; this.falls.clear(); return ticks > 1200 ? this.say('rewound') : null; }

  see(w: World, s: WorldState, ev: readonly SimEvent[]): string | null {
    if (s.frozen && !ev.length) return null;
    this.ticks++;
    if (ev.some(e => e.t === 'wrote' || e.t === 'moved')) ways(s, this.way);
    for (const k of this.notice(w, s, ev)) { const line = this.say(k); if (line) return line; }
    return null;
  }

  private times(k: string): number { const n = (this.count.get(k) ?? 0) + 1; this.count.set(k, n); return n; }

  /** Everything worth a remark in this tick, the most telling first. */
  private *notice(w: World, s: WorldState, ev: readonly SimEvent[]): Generator<LineKey> {
    const p = s.player, body = (b: string) => s.bodies[b]!, speed = Math.hypot(...p.vel), on = (kind: string, b?: string): boolean => s.signs.some(g => g.kind === kind && g.by === 'player' && (!b || g.a.id === b || g.b?.id === b));
    for (const e of ev) if (e.t === 'refused') { const k = WHY[e.why]; if (k) yield k; }
    yield* this.here(w, s, ev);

    for (const e of ev) switch (e.t) {
      case 'wrote': {
        const g = s.signs.find(x => x.id === e.sign)!;
        if (!e.complete) yield 'waiting';
        else if (e.kind === 'equals' && g.a.on === 'body') yield 'linked';
        else if (e.kind === 'minus' && g.a.on === 'body' && g.a.id === p.holding) yield 'held';
        else if (e.kind === 'double' && g.a.on === 'body') yield 'bigCrate';
        else if (g.a.on === 'surface' && e.kind !== 'equals' && !on('equals')) yield 'idleSign';
        break;
      }
      case 'erased': if (++this.erased === 6) yield 'undecided'; break;
      case 'passed':
        if (e.who === 'player') {
          this.passes = [...this.passes.filter(t => this.ticks - t < 20 * S), this.ticks];
          if (e.flipped && p.grav < 0) yield 'upsideDown';
          if (p.scale > 1) yield 'big'; else if (p.scale < 1) yield 'small';
          if (this.passes.length >= 5) yield p.grounded || speed < 8 ? 'inAndOut' : 'longFall';
          yield 'firstDoor';
        } else {
          if (body(e.who).scale < 0.6) yield 'tinyCrate';
          yield 'crateThrough';
        }
        break;
      case 'picked': yield 'carry'; break;
      case 'dropped': if (bodyMass(w, s, e.id) > 1) yield 'tooHeavy'; break;
      case 'landed': if (e.who === 'player') { /* Only on arrival. */ if (p.grav < 0 && this.times('up') === 1) yield 'bump'; } else if (bodyGrav(s, e.who) < 0) yield 'roof'; else if (e.speed > 5 && w.level.id !== 'r2-endless-fall') yield 'dropped'; break;
      default: break;
    }

    this.pushed = ev.some(e => e.t === 'pushing' && !e.moved) ? this.pushed + 1 : ev.some(e => e.t === 'pushing') ? 0 : Math.max(0, this.pushed - 2);
    if (this.pushed > 1.6 * S) { this.pushed = -6 * S; if (w.level.id !== 'finale') yield 'heavy'; }
    this.air = p.grounded ? 0 : this.air + 1;
    if (this.air > 4 * S && speed > 12) yield 'longFall';
    if (speed > 29.5) yield 'topSpeed';
    if (p.grav < 0 && p.grounded) { if (this.times('ceiling') === 6 * S) yield 'ceiling'; }
    this.still = Math.hypot(p.vel[0], p.vel[2]) < 0.05 && p.grounded && !ev.length ? this.still + 1 : 0;
    if (this.still === 75 * S) yield 'still';
    // Standing in front of something that is light enough by itself, but not together with what it is linked to.
    const lift = PLAYER.lift * p.scale ** 3, stuck = !p.holding && this.still > 0 && w.bodyIds.some(b => {
      const d = w.body[b]!, dx = s.bodies[b]!.pos[0] - p.pos[0], dz = s.bodies[b]!.pos[2] - p.pos[2], far = Math.hypot(dx, dz);
      return !d.rail && !d.strappedTo && !d.fixedXZ && far < 1.4 * p.scale && -(Math.sin(p.yaw) * dx + Math.cos(p.yaw) * dz) > 0.8 * far && bodyMass(w, s, b) <= lift && joinedMass(w, s, b) > lift;
    });
    this.pair = stuck ? this.pair + 1 : 0;
    if (this.pair >= 2 * S) yield 'pairHeavy';
  }

  /** Remarks that belong to one room. */
  private *here(w: World, s: WorldState, ev: readonly SimEvent[]): Generator<LineKey> {
    const p = s.player, feet = p.pos[1] - 0.85 * p.scale, minus = (id: string): boolean => bodyGrav(s, id) < 0, b = s.bodies;
    switch (w.level.id) {
      case 'r1-joint-effort':
        if (s.solvedAt === null && minus('table') && b.table!.pos[1] > 4) yield 'tableGone';
        if (minus('table') && !minus('crate') && Math.abs(p.pos[0]) < 0.8 && Math.abs(p.pos[2] + 1.8) < 0.8 && feet < 0.1 && this.times('stand') === 2 * S) yield 'tableStays';
        break;
      case 'r1-umbrella': if (p.grounded && feet < -4.5) yield 'shortFall'; break;
      case 'r1-equilibrium': {
        const y = b.mine!.pos[1], v = Math.abs(b.mine!.vel[1]);
        if (y > 7.1) yield 'panTop'; else if (y > 1 && v < 0.02 && !minus('trunk') && this.times('rest') === S) yield 'balance';
        break;
      }
      case 'r2-here-is-there': if (ev.some(e => e.t === 'mech' && e.id === 'button' && !e.active)) yield 'buttonLeft'; break;
      case 'r2-endless-fall': {
        // How fast something was going towards the planks a tick ago, for when they stop it.
        const planks = w.level.mechanisms.find(m => m.type === 'barricade')!, near = (z: number, half: number): boolean => z - half < planks.max[2] + 0.1;
        const hit = near(b.crate!.pos[2], 0.4) ? -b.crate!.vel[2] : near(p.pos[2], 0.25) ? -p.vel[2] : 0, fast = Math.max(-b.crate!.vel[2], -p.vel[2]);
        if (!s.mechs.planks!.active && this.shot > 5 && hit < 1 && fast < 1) yield 'bent';
        this.shot = fast;
        for (const e of ev) {
          if (e.t === 'passed' && e.who === 'crate') { const n = (this.falls.get('crate') ?? 0) + 1; this.falls.set('crate', n); if (n === 5) yield 'loops'; }
          if (e.t === 'broke') yield Math.hypot(...p.vel) > 10 ? 'smashYou' : 'smash';
        }
        break;
      }
      case 'r2-twins': {
        const links = s.signs.some(g => g.kind === 'equals' && g.b);
        if (links && b.twin!.pos[2] < -0.5 && b.twin!.pos[2] > -1.2 && b.mine!.pos[2] < -1.2) yield 'oneShort';
        break;
      }
      case 'r2-ballast': {
        const riding = Math.abs(p.pos[0]) < 0.9 && p.pos[2] < -1 && p.grounded, plat = b.platform!;
        if (ev.some(e => e.t === 'mech' && e.id === 'key' && e.active)) yield 'keyDone';
        // On the way up they took the − off the crate again, and now it pulls the platform down.
        const extra = riding && s.mechs.door!.active && !!p.holding && !minus(p.holding) && plat.pos[1] > -6 && plat.vel[1] < -0.1;
        if (extra) yield 'oneTooMany';
        if (riding && minus('platform') && minus('trunk') && plat.vel[1] > 0.5) yield 'liftOff';
        if (riding && !p.holding && minus('trunk') && Math.abs(plat.vel[1]) < 0.01 && plat.pos[1] > -0.5 && this.times('hover') === S) yield 'hover';
        if (!extra && riding && p.holding && !minus(p.holding) && plat.vel[1] < -0.3) yield 'sink';
        break;
      }
      case 'r3-seesaw':
        if (!s.mechs.beam!.active && p.holding !== 'crate' && Math.abs(b.crate!.pos[0]) < 1.05 && b.crate!.pos[2] > 0.3 && b.crate!.pos[2] < 4.9 && this.times('plank') >= S) yield bodyMass(w, s, 'crate') > 1 ? 'beamFloor' : 'beamPlank';
        if (s.mechs.beam!.active) yield 'beamDone';
        else if (p.holding !== 'crate' && b.crate!.pos[2] > 1.5 && b.crate!.pos[2] < 4.4 && Math.abs(b.crate!.pos[0] - 1.55) < 0.1 && this.times('tray') === 2 * S) yield 'beamBack';
        break;
      case 'r3-uneven-door': if (p.scale > 1 && feet > 4 && p.pos[2] < -9 && Math.abs(p.pos[0] - 0.1) < 1.4) yield 'tooTall';
        // The board stays below, so its hints come along.
        if (p.scale > 1 && feet > 4 && p.pos[2] < -4) { const n = this.times('giant'); if (n > 25 * S) yield 'shrink'; if (n > 70 * S) yield 'shrinkHow'; }
        break;
      case 'r3-ceiling-exam': if (p.grav < 0 && !s.mechs.button!.active && Math.hypot(p.pos[0], p.pos[2] + 5.8) < 0.7 && this.times('three') === S) yield 'threeOfFour';
        if (p.grav < 0 && s.mechs.button!.active && p.pos[2] < -12.2 && this.times('across') === 2 * S) yield 'paperBehind';
        if (p.grounded && p.grav > 0 && feet < -4 && this.times('pit') === S) yield 'pitExam';
        break;
      case 'corridor': {
        const m = s.mechs.shy;
        if (p.pos[2] < -10 && m) { this.shy++; if (this.shy === 8 * S) yield 'shyEarly'; if (this.shy === 28 * S) yield 'shy'; }
        break;
      }
      case 'hall': if (this.times('hall') === 12 * S) yield 'hallEarly'; break;
      case 'finale':
        if (this.times('hall') === 4 * S) yield 'finale';
        if (ev.some(e => e.t === 'landed' && e.who !== 'player') && Object.values(b).some(q => q.pos[1] < 0.1)) yield 'hollow';
        // On the ceiling there is still something to do about a gap. After the fall there is not.
        if (p.grav < 0 && p.grounded && b.bookcase!.pos[2] < -4.8 && b.bookcase!.pos[2] > -9.2 && Math.hypot(...b.bookcase!.vel) < 0.05) { if (this.times('gap') === 6 * S) yield 'stairsShort'; }
        // Two pieces that touch are too heavy to push, or you step on top of the lower one. Not when the row is finished.
        if (p.grav < 0 && b.bookcase!.pos[2] > -9.4) {
          const row = [b.bookcase!, b.cabinet!, b.bench!].map(q => q.pos[2]), touch = row.some((z, i) => row.some((o, j) => j > i && Math.abs(z - o) < 0.86));
          if (touch && (p.grounded && p.pos[1] + 0.85 < 7.7 || ev.some(e => e.t === 'pushing' && !e.moved)) && this.times('together') === S / 2) yield 'together';
        }
        break;
      default: break;
    }
  }
}
