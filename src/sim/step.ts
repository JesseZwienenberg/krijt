import { TICK, type Intent, type Mechanism, type SimEvent, type V3, type WorldState } from '../contracts';
import { axisOf, overlapsOn, signOf, type Box } from './geom';
import { bodyBox, bodyGrav, bodyMass, playerBox } from './laws';
import { carryAt, command, tire } from './commands';
import { slide, walk } from './horizontal';
import { vertical } from './vertical';
import { Space } from './doors';
import { exitBox, shy } from './special';
import { seesaw } from './seesaw';
import type { World } from './world';
import { PLAYER } from '../contracts';

export const IDLE: Intent = { move: [0, 0], look: [0, 0], commands: [] };

/** One tick of 1/60 s. Changes `s` in place. While time is frozen only looking and commands have an effect. */
export function step(w: World, s: WorldState, intent: Intent): SimEvent[] {
  const ev: SimEvent[] = [], p = s.player;
  p.yaw -= intent.look[0] * p.grav;
  p.pitch = Math.max(-1.5, Math.min(1.5, p.pitch + intent.look[1]));
  for (const c of intent.commands) command(w, s, c, ev);
  if (s.frozen || s.exited) return ev;

  s.tick++;
  if (p.holding) tire(w, s, ev);
  const sp = new Space(w, s);
  if (sp.gates.length) for (const id of ['player', ...w.bodyIds]) {
    if (id !== 'player' && (s.bodies[id]!.broken || id === p.holding)) continue;
    const box = id === 'player' ? playerBox(s) : bodyBox(w, s, id), at = id === 'player' ? p.pos : s.bodies[id]!.pos, push = sp.centre(id, box, TICK);
    for (const axis of [0, 2] as const) if (push[axis]) at[axis] += sp.move(id, box, axis, push[axis]);
  }
  const from: V3 = [...p.pos];
  walk(w, s, intent.move, sp, TICK, ev);
  slide(w, s, sp, TICK, ev);
  for (const m of w.level.mechanisms) if (m.type === 'shy') shy(w, s, m, from, ev);
  vertical(w, s, sp, TICK, ev);
  if (sp.gates.length) sp.pass(ev);
  if (p.holding) s.bodies[p.holding]!.pos = carryAt(w, s, p.holding, sp).pos;
  mechanisms(w, s, ev);
  const me = playerBox(s);
  for (const x of w.level.exits) if ((x.needs ?? []).every(n => s.mechs[n]!.active) && inside(me, exitBox(w, s, x.id))) { s.exited = x.id; ev.push({ t: 'exit', id: x.id, to: x.to }); break; }
  return ev;
}

const inside = (a: Box, b: Box): boolean => overlapsOn(a, b, 0) && overlapsOn(a, b, 1) && overlapsOn(a, b, 2);

/** Mass leaning on a pad, including what is stacked behind it. */
export function load(w: World, s: WorldState, b: Extract<Mechanism, { type: 'button' }>): number {
  const axis = axisOf(b.normal), n = signOf(b.normal);
  if (axis !== 1) return 0;
  // The slope around the pad is part of it: what stands on that looks as if it presses, so it does.
  const [hw, hd] = [b.size[0] / 2 + 0.12, b.size[1] / 2 + 0.12], y = b.at[1];
  const pad: Box = { min: [b.at[0] - hw, y - 0.06, b.at[2] - hd], max: [b.at[0] + hw, y + 0.06, b.at[2] + hd] };
  const all = [{ id: 'player', box: playerBox(s), f: 0 }, ...w.bodyIds.filter(id => !s.bodies[id]!.broken && id !== s.player.holding).map(id => ({ id, box: bodyBox(w, s, id), f: bodyMass(w, s, id) * bodyGrav(s, id) }))];
  all[0]!.f = PLAYER.mass * s.player.scale ** 3 * s.player.grav + (s.player.holding ? bodyMass(w, s, s.player.holding) * bodyGrav(s, s.player.holding) : 0);
  const seen = new Set<string>();
  const press = (box: Box): number => {
    let sum = 0;
    for (const o of all) {
      if (seen.has(o.id) || !overlapsOn(o.box, box, 0) || !overlapsOn(o.box, box, 2)) continue;
      const gap = n > 0 ? o.box.min[1] - box.max[1] : box.min[1] - o.box.max[1];
      if (gap > 0.002 || gap < -0.13) continue;
      seen.add(o.id);
      sum += Math.max(0, o.f * n + press(o.box));
    }
    return sum;
  };
  return press(pad);
}

function mechanisms(w: World, s: WorldState, ev: SimEvent[]): void {
  for (const m of w.level.mechanisms) {
    const st = s.mechs[m.id]!, was = st.active;
    if (m.type === 'button') {
      st.active = load(w, s, m) >= m.mass - 1e-9;
      st.value = Math.max(0, Math.min(1, st.value + (st.active ? 8 : -8) * TICK));
    } else if (m.type === 'door') {
      const box: Box = m, busy = st.value > 0 && [playerBox(s), ...w.bodyIds.map(id => bodyBox(w, s, id))].some(b => inside(b, box));
      st.active = (!!m.latch && was) || busy || m.needs.every(n => s.mechs[n]!.active);
      st.value = Math.max(0, Math.min(1, st.value + (st.active ? 1.1 : -1.6) * TICK));
    } else if (m.type === 'zone') {
      const box: Box = m;
      st.active = (m.needs ?? []).every(n => s.mechs[n]!.active) && ((m.who !== 'body' && s.player.scale <= (m.fits ?? Infinity) && inside(playerBox(s), box))
        || (m.who !== 'player' && w.bodyIds.some(id => !s.bodies[id]!.broken && !(m.still && Math.hypot(...s.bodies[id]!.vel) >= 0.05) && inside(bodyBox(w, s, id), box))));
    }
    if (m.type === 'seesaw') seesaw(w, s, m);
    if (st.active !== was) ev.push({ t: 'mech', id: m.id, active: st.active });
    // A door counts when it is really open: a pulse of its button is not a solution.
    if ((m.type === 'door' ? st.active && st.value >= 0.6 : st.active) && s.solvedAt === null && w.level.solvedBy === m.id) { s.solvedAt = s.tick; ev.push({ t: 'solved' }); }
  }
}
