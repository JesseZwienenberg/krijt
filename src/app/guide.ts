import type { V3, WorldState } from '../contracts';
import { GOALS, GUIDE } from '../content/guide';
import { bodyBox, chalkUsed, lawless, targetFrame, type World } from '../sim';

/** One thing to do now. `at` is a place in the room, `el` a button. `tap` shows a finger there, otherwise it is only pointed out. */
export interface Tip { id: string; text: string; title?: string; at?: V3; el?: string; tap?: boolean; hand?: 'walk' | 'look' | 'stroke'; low?: boolean }
/** What the guide looks at in every frame. */
export interface Now { world: World; state: WorldState; dt: number; page: boolean; busy: boolean; context: { do: 'pick' | 'drop' | 'use'; id: string } | null; solved(id: string): boolean }

/**
 * Takes a new player by the hand: says what to do now, until they have done it. What was learned stays learned,
 * so everything comes once. It only looks, and never changes the game.
 */
export class Guide {
  private level = ''; private walked = 0; private turned = 0; private last: { pos: V3; yaw: number; pitch: number } | null = null;
  private shown = 0; private goal = 0; private stuck = 0; private tries = 0; private hinted = false; private wrote = 0; private calm = 0; private empty = 0; private won = 0;
  /** A tap puts the text about the room away: it has been read. */
  tapped(): void { if (this.level && this.goal > 0.6) this.learn(`goal ${this.level}`); }
  /** Taps on things that take no chalk. */
  pokes = 0;
  constructor(readonly learned: string[], private readonly save: () => void) {}

  knows(k: string): boolean { return this.learned.includes(k); }
  learn(k: string): void { if (!this.knows(k)) { this.learned.push(k); this.save(); } }
  enter(): void { this.last = null; this.level = ''; }
  /** A page was closed without a sign. */
  failed(): void { this.tries++; }
  /** The player asked the blackboard. */
  asked(): void { this.hinted = true; this.stuck = 0; }

  see(n: Now): Tip | null {
    const { world: w, state: s, dt } = n, p = s.player, l = w.level;
    if (this.level !== l.id) { this.level = l.id; this.shown = this.goal = this.stuck = this.wrote = this.tries = this.calm = this.empty = this.won = 0; this.hinted = false; }
    if (n.busy) return null;
    if (this.last) {
      const d = Math.hypot(p.pos[0] - this.last.pos[0], p.pos[2] - this.last.pos[2]); if (d < 1) this.walked += d;
      this.turned += Math.abs(p.yaw - this.last.yaw) + Math.abs(p.pitch - this.last.pitch);
    }
    this.last = { pos: [...p.pos], yaw: p.yaw, pitch: p.pitch };
    if (n.solved('r1-wardrobe')) for (const k of ['walk', 'look', 'write']) this.learn(k);
    if (this.walked > 2.2) this.learn('walk'); if (this.turned > 0.4) this.learn('look');
    if (p.holding) this.learn('pick');

    // While something rises or falls, the plan is still at work: nobody is stuck then.
    const moving = !s.frozen && [p, ...Object.values(s.bodies)].some(b => Math.abs(b.vel[1]) > 0.05); this.calm = moving ? 0 : this.calm + dt; if (moving) { this.wrote = 0; this.stuck = Math.min(this.stuck, 55); }
    const mine = s.signs.filter(g => g.by === 'player');
    for (const q of mine) this.learn(q.kind === 'equals' && !q.b ? 'half equals' : q.kind);
    if (n.page && (this.knows('write') || l.id !== 'r1-wardrobe')) {
      if (mine.some(q => q.kind === 'equals' && !q.b)) return this.knows('equals') ? null : { id: 'second', text: GUIDE.second };
      if (l.signs.includes('double') && !this.knows('double')) return { id: 'double', text: GUIDE.double, el: '#sign-double' };
      return l.signs.includes('equals') && !l.signs.includes('double') && !this.knows('half equals') ? { id: 'equals', text: GUIDE.equals, el: '#sign-equals' } : null;
    }
    if (n.page) return this.tries > 1 ? { id: 'button', text: GUIDE.button, el: '#sign-minus', tap: true } : { id: 'stroke', text: GUIDE.stroke, hand: 'stroke' };
    if (l.id === 'r1-wardrobe' && s.solvedAt === null) { const t = this.wardrobe(n, mine); if (t) return t; }
    if (l.id === 'r1-wardrobe' && s.solvedAt !== null) return n.solved(l.id) ? null : { id: 'open', text: GUIDE.open, at: [0, 1.3, -5] };
    if (!s.frozen && !this.knows('walk')) return { id: 'walk', text: GUIDE.walk, hand: 'walk' };
    if (!s.frozen && !this.knows('look')) return { id: 'look', text: GUIDE.look, hand: 'look' };
    const exit = l.exits[0], out: V3 | undefined = exit && [0, 1, 2].map(i => (exit.min[i]! + exit.max[i]!) / 2) as V3;
    if (l.id === 'hall') return n.solved('r1-wardrobe') ? { id: 'back', text: GUIDE.back, at: [-6, 1.4, -2.4] } : { id: 'hall', text: GUIDE.hall, at: [-6, 1.4, -2.4] };
    if (l.id === 'corridor') {
      if (!n.solved('r1-wardrobe')) return { id: 'corridor', text: GUIDE.corridor, at: [1.65, 1.3, -2.6] };
      if (n.solved('r1-equilibrium') && !n.solved('r2-here-is-there')) return { id: 'next', text: GUIDE.next, at: [-1.65, 1.3, -8] };
      if (n.solved('r2-ballast') && !n.solved('r3-seesaw') && this.time(dt) > 40) return { id: 'last', text: GUIDE.last };
      return null;
    }

    // Every other room: first where to go, then only what is new.
    if (l.id === 'finale' && lawless(w, s)) {
      // Not when the way up stands, and not to somebody who is climbing it.
      const front = l.mechanisms.find(m => m.type === 'door'), z = front?.type === 'door' ? front.max[2] : 0, sill = l.exits.find(x => x.to === 'credits')!.min[1], stairs = w.bodyIds.map(id => bodyBox(w, s, id)).some(b => b.min[0] < 0.6 && b.max[0] > -0.6 && b.min[2] < z + 1.2 && b.max[1] > sill - 0.9);
      this.won += dt; return !stairs && p.pos[1] < 1.5 && this.won > 16 && this.won < 40 ? { id: 'over', text: GUIDE.over, el: '#rewind' } : null;
    }
    // What fell into the hollow cannot be lifted out again.
    if (l.id === 'finale' && l.bodies.some(b => s.bodies[b.id]!.pos[1] - b.size[1] / 2 < -0.3) && !this.knows('sunk') && this.spend('sunk', dt, 14)) return { id: 'sunk', text: GUIDE.sunk, el: '#rewind' };
    const door = l.mechanisms.some(m => m.type === 'door' && s.mechs[m.id]!.active), back = l.surfaces.find(f => l.id === 'r3-uneven-door' && f.id === 'big');
    if (back && door && p.scale > 1 && p.grounded) {
      const there = mine.some(q => q.kind === 'equals' && [q.a, q.b].some(t => t?.on === 'surface' && t.id === 'big'));
      return there || !this.spend('big', dt, 25) ? null : { id: 'big', text: GUIDE.big, at: back.at, low: true };
    }
    // The beam is the bridge: first to where it begins, then along it.
    const over: V3 | null = l.id === 'r3-seesaw' && p.pos[2] > -4.4 ? (Math.abs(p.pos[0]) < 0.6 && p.pos[2] < 5.6 ? [0, 0.2, -4.6] : [0, 0.2, 4.6]) : null;
    if (s.solvedAt !== null) return l.room && out && (l.room === 1 || (this.won += dt) < 9 || this.won > 25) ? over ? { id: 'over-beam', text: GUIDE.beam, at: over, low: true } : { id: 'out', text: GUIDE.out, at: out, low: true } : null;
    if (l.room && out && door && (this.won += dt) < 7) return { id: 'opened', text: GUIDE.opened, at: out, low: true };
    if (mine.some(q => q.kind === 'equals' && !q.b) && !this.knows('half')) { if (this.spend('half', dt, 9)) return { id: 'half', text: GUIDE.half }; }
    const goal = GOALS[l.id], g = `goal ${l.id}`;
    if (mine.length) this.learn(g);
    if (goal && !this.knows(g)) { this.goal += dt * (p.holding ? 3 : Math.hypot(p.vel[0], p.vel[2]) > 1 ? 1.6 : 1); if (this.goal > 3 + goal.length * 0.06) this.learn(g); return { id: g, title: l.title, text: goal, ...(l.id === 'r1-joint-effort' ? {} : { low: true }), ...(l.id === 'finale' ? { at: [0, 2.7, -10] as V3 } : out ? { at: out } : {}) }; }
    if (l.id === 'r1-joint-effort' && !n.solved(l.id)) return this.joint(n, mine);
    const lone = mine.find(q => q.kind === 'double' && q.a.on === 'surface' && !mine.some(e => e.kind === 'equals' && [e.a, e.b].some(t => t?.on === 'surface' && t.id === q.a.id)));
    if (lone && !this.knows('dormant') && this.spend('dormant', dt, 9)) return { id: 'dormant', text: GUIDE.dormant };
    if (s.frozen && mine.length && !this.knows('edit') && this.spend('edit', dt, 8)) { return { id: 'edit', text: GUIDE.edit, el: '#freeze' }; }
    if (n.context?.do === 'pick' && l.id !== 'r1-joint-effort' && !this.knows('pick')) return { id: 'pick', text: GUIDE.pick, el: '#context', at: s.bodies[n.context.id]!.pos };
    const tied = l.id === 'r2-twins' && !s.frozen && !p.holding && !n.context && mine.find(q => q.kind === 'equals' && q.b && q.a.on === 'body'), near = tied ? [tied.a.id, tied.b!.id].map(id => s.bodies[id]!.pos).find(b => Math.hypot(b[0] - p.pos[0], b[2] - p.pos[2]) < 1.5) : null;
    if (near && !this.knows('tied') && this.spend('tied', dt, 7)) return { id: 'tied', text: GUIDE.tied, at: near };
    if (p.holding && !this.knows('drop') && this.spend('drop', dt, 6)) return { id: 'drop', text: GUIDE.drop, el: '#context' };
    if (!s.frozen && l.chalk > 0 && chalkUsed(s) >= l.chalk) { this.wrote += dt; if (this.wrote > 14 && l.id !== 'finale' && !this.knows('rewind') && this.spend('rewind', dt, 9)) return { id: 'rewind', text: GUIDE.rewind, el: '#rewind' }; }
    // Nothing written for a while: say again where to go.
    this.empty = mine.length || s.frozen ? 0 : this.empty + dt; if (goal && this.empty > 35) { if (this.empty > 45) this.empty = -30; return { id: `${g} again`, text: goal, low: true, ...(out ? { at: out } : {}) }; }
    if (l.room && !this.hinted && this.time(dt) > 45) { if (this.stuck > 60) this.stuck = -30; return { id: 'stuck', text: GUIDE.stuck, el: '#hint-now' }; }
    return null;
  }

  /** The first room, step by step, read from what is there: a sign that is wiped off again simply brings its step back. */
  private wardrobe(n: Now, mine: WorldState['signs']): Tip | null {
    const { world: w, state: s } = n, right = mine.some(g => g.a.id === 'wardrobe');
    if (right) { this.learn('write'); return s.frozen ? { id: 'play', text: GUIDE.play, el: '#freeze', tap: true } : { id: 'wait', text: GUIDE.open.split('.')[0] + '.' }; }
    if (mine.length) return { id: 'wall', text: GUIDE.wall, at: targetFrame(w, s, mine[0]!.a).at, tap: true };
    if (!s.frozen && !this.knows('look') && !this.knows('walk')) return null;
    return { id: 'wardrobe', text: GUIDE.wardrobe, at: targetFrame(w, s, { on: 'body', id: 'wardrobe', face: '+z', u: 0, v: 0 }).at, tap: true };
  }
  /** The second room, also step by step: two things push together, and you ride along. */
  private joint(n: Now, mine: WorldState['signs']): Tip | null {
    const { world: w, state: s } = n, p = s.player.pos, t = bodyBox(w, s, 'table'), has = (id: string): boolean => mine.some(g => g.a.id === id);
    const at = (id: 'crate' | 'table'): V3 => targetFrame(w, s, { on: 'body', id, face: id === 'crate' ? '+z' : '+y', u: 0, v: 0 }).at;
    const on = Math.abs(p[0]) < 0.9 && p[2] > t.min[2] - 0.2 && p[2] < t.max[2] + 0.2 && p[1] > t.max[1] && p[1] < t.max[1] + 1.3;
    if (has('table') && !on && t.max[1] > 1) return { id: 'gone', text: GUIDE.gone, at: at('table'), tap: true };
    if (has('crate') && has('table')) return !on ? { id: 'mount', text: GUIDE.mount, at: at('table') } : s.frozen ? { id: 'lift', text: GUIDE.lift, el: '#freeze', tap: true } : { id: 'ride', text: GUIDE.ride, low: true };
    if (has('crate')) return on ? { id: 'table', text: GUIDE.table, at: at('table'), tap: true } : { id: 'mount', text: GUIDE.mount, at: at('table') };
    return { id: has('table') ? 'under' : 'crate', text: has('table') ? GUIDE.under : GUIDE.crate, at: at('crate'), tap: true };
  }
  private time(dt: number): number { return (this.stuck += dt); }
  /** Shows something for a while, and then never again. */
  private spend(k: string, dt: number, seconds: number): boolean { if (k !== this.was) { this.was = k; this.shown = 0; } this.shown += dt; if (this.shown > seconds) { this.learn(k); return false; } return true; }
  private was = '';
}
