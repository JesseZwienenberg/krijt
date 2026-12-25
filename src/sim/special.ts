import type { Mechanism, SignState, SimEvent, V3, WorldState } from '../contracts';
import { DIRS, dot, overlaps, add, type Box } from './geom';
import { bodyBox, playerBox } from './laws';
import { statics, type World } from './world';

/** The two things in the school that are not signs: the shy end of the corridor, and the assumption of the proof. */

type Shy = Extract<Mechanism, { type: 'shy' }>;

/** Where an exit is now. The one behind the shy door moves along with it. */
export function exitBox(w: World, s: WorldState, id: string): Box {
  const x = w.level.exits.find(e => e.id === id)!, m = w.level.mechanisms.find(m => m.type === 'shy' && m.exit === id) as Shy | undefined;
  if (!m) return x;
  const by = add(s.bodies[m.body]!.pos, w.body[m.body]!.at, -1);
  return { min: add(x.min, by), max: add(x.max, by) };
}

/** The end of the corridor steps away from a player who looks at it, and comes closer behind the back of one who does not. */
export function shy(w: World, s: WorldState, m: Shy, from: V3, ev: SimEvent[]): void {
  const p = s.player, b = s.bodies[m.body]!, st = s.mechs[m.id]!, to = DIRS[m.toward], step = dot(add(p.pos, from, -1), to), look = dot([-Math.sin(p.yaw), 0, -Math.cos(p.yaw)], to) > 0.5;
  // Looking, it keeps its distance in both directions. Not looking, it can only come closer.
  let by = look ? step * m.grow : -Math.max(0, step) * m.shrink;
  // The longest it gets. Any longer, and a jump back would put the player behind the place where the corridor starts.
  const start = w.body[m.body]!.at, gap = dot(add(b.pos, from, -1), to), most = dot(add(start, w.level.spawn.at, -1), to) + m.far - m.period;
  if (by > step && gap + by - step > most) by = Math.max(step, most - gap + step);
  const next = Math.max(0, st.value + by), was = b.pos;
  b.pos = add(b.pos, to, next - st.value);
  if (overlaps(bodyBox(w, s, m.body), playerBox(s), 1e-6)) { b.pos = was; return; }
  st.value = next;
  if (st.value <= m.far) return;
  const back = to.map(n => -n * m.period) as V3, me = playerBox(s), there: Box = { min: add(me.min, back), max: add(me.max, back) };
  if (statics(w, s).some(o => overlaps(there, o, 1e-4))) { b.pos = add(b.pos, to, m.far - st.value); st.value = m.far; return; }
  st.value -= m.period; b.pos = add(b.pos, back); p.pos = add(p.pos, back);
  ev.push({ t: 'jumped', by: back, body: m.body });
}

/** Whether this sign is the assumption that holds up every law. */
export const assumption = (w: World, g: SignState): string | null =>
  g.by === 'kwast' ? w.level.mechanisms.find(m => m.type === 'proof' && m.sign === g.id - 1)?.id ?? null : null;

/** After the assumption is gone, no sign means anything any more, and nothing can be written. */
export const lawless = (w: World, s: WorldState): boolean => w.level.mechanisms.some(m => m.type === 'proof' && s.mechs[m.id]!.active);
