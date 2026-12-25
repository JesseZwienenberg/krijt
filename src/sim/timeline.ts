import type { Intent, SimEvent, WorldState } from '../contracts';
import { chalkUsed } from './laws';
import { IDLE, step } from './step';
import { clone, start, type World } from './world';

const EVERY = 60;

/**
 * The whole history of an attempt, as the inputs plus a copy of the world once per second.
 * Rewinding recomputes a second at a time, so it is exact and costs little memory.
 */
export class Timeline {
  state: WorldState;
  private log: Intent[] = [];
  private keys: WorldState[] = [];
  /** The most chalk in use at once, up to and including each remembered tick. */
  private most: number[] = [];
  private tail: { from: number; states: WorldState[] } | null = null;

  constructor(readonly world: World, from?: WorldState) {
    this.state = from ? clone(from) : start(world);
    this.keys.push(clone(this.state));
  }

  get length(): number { return this.log.length; }
  /** How many pieces of chalk this attempt took: a sign that was wiped off still counts, what was rewound does not. */
  get chalk(): number { return this.most.at(-1) ?? chalkUsed(this.state); }

  /** Runs one tick. Ticks in which nothing can happen (frozen, no input) are not remembered. */
  advance(intent: Intent): SimEvent[] {
    if (this.state.frozen && !intent.commands.length && !intent.look[0] && !intent.look[1]) return step(this.world, this.state, IDLE);
    const was = this.chalk, ev = step(this.world, this.state, this.keep(intent)); this.most[this.log.length - 1] = Math.max(was, chalkUsed(this.state)); return ev;
  }

  private keep(i: Intent): Intent {
    if (this.log.length && this.log.length % EVERY === 0 && this.keys.length === this.log.length / EVERY) this.keys.push(clone(this.state));
    this.tail = null;
    this.log.push({ move: [...i.move], look: [...i.look], commands: i.commands });
    return i;
  }

  /** The state one remembered tick ago. */
  get before(): WorldState | null {
    if (!this.log.length) return null;
    const n = this.log.length - 1, k = Math.floor(n / EVERY);
    if (!this.tail || this.tail.from !== k) {
      const s = clone(this.keys[k]!), states = [clone(s)];
      for (let i = k * EVERY; i < n; i++) { step(this.world, s, this.log[i]!); states.push(clone(s)); }
      this.tail = { from: k, states };
    }
    return this.tail.states[n - k * EVERY]!;
  }

  /** Goes back one remembered tick. False at the beginning. */
  back(): boolean {
    const was = this.before; if (!was) return false;
    const n = this.log.length - 1; this.state = clone(was);
    this.log.length = this.most.length = n;
    this.keys.length = Math.min(this.keys.length, Math.floor(n / EVERY) + 1);
    return true;
  }

  /** The inputs so far, for recorded solutions. */
  record(): Intent[] { return this.log.map(i => ({ ...i })); }
}

/** Runs the real simulation ahead with no input: where things will be. */
export function predict(w: World, s: WorldState, ticks: number, every = 6): { player: number[][]; bodies: Record<string, number[][]> } {
  const c = clone(s), out: { player: number[][]; bodies: Record<string, number[][]> } = { player: [[...c.player.pos]], bodies: Object.fromEntries(w.bodyIds.map(id => [id, [[...c.bodies[id]!.pos]]])) };
  c.frozen = false;
  for (let i = 1; i <= ticks; i++) {
    step(w, c, IDLE);
    if (i % every === 0) { out.player.push([...c.player.pos]); for (const id of w.bodyIds) out.bodies[id]!.push([...c.bodies[id]!.pos]); }
  }
  return out;
}
