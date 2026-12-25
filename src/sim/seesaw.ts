import { PLAYER, TICK, type Mechanism, type MechState, type V3, type WorldState } from '../contracts';
import { overlaps, overlapsOn, type Box } from './geom';
import { bodyBox, bodyGrav, bodyMass, playerBox } from './laws';
import type { World } from './world';

type Beam = Extract<Mechanism, { type: 'seesaw' }>;
const TRAY = 0.45, PIECE = 0.4;

/** Height of the top of the beam at distance d on the player's side. */
export const beamTop = (m: Beam, value: number, d: number): number => m.pivot[1] - Math.sin(m.tilt * value) * d;
export const beamReach = (m: Beam): number => Math.max(...m.notches, m.preload.at) + 0.7;
const place = (m: Beam, d: number, across: number, hd: number, ha: number, top: number, thick: number): Box => {
  const x = m.axis === 'x', c: V3 = [m.pivot[0] + (x ? d : across), top, m.pivot[2] + (x ? across : d)];
  return { min: [c[0] - (x ? hd : ha), top - thick, c[2] - (x ? ha : hd)], max: [c[0] + (x ? hd : ha), top, c[2] + (x ? ha : hd)] };
};
const tray = (m: Beam, value: number, d: number): Box => place(m, d, m.side, TRAY, TRAY, beamTop(m, value, d), 0.1);

/** The plank as short level pieces, and the trays. */
export function beamBoxes(m: Beam, st: MechState): Box[] {
  const L = beamReach(m), out = m.notches.map(d => tray(m, st.value, d));
  if (st.value === 0) out.push(place(m, 0, 0, L, m.width / 2, m.pivot[1], 0.2));
  else { const n = Math.round((2 * L) / PIECE), h = L / n; for (let i = 0; i < n; i++) { const d = -L + h * (2 * i + 1); out.push(place(m, d, 0, h, m.width / 2, beamTop(m, st.value, d), 0.2)); } }
  return out;
}

export function seesaw(w: World, s: WorldState, m: Beam): void {
  const st = s.mechs[m.id]!, was = beamBoxes(m, st), before = st.value;
  if (st.active) return;
  const on = (b: Box, t: Box): boolean => overlapsOn(b, t, 0) && overlapsOn(b, t, 2) && Math.abs(b.min[1] - t.max[1]) < 0.02;
  const ax = m.axis === 'x' ? 0 : 2, side = ax === 0 ? 2 : 0, riders: { box: Box; pos: V3 }[] = [];
  let turn = -m.preload.mass * m.preload.at, loaded = false;
  for (const id of w.bodyIds) {
    const b = s.bodies[id]!;
    if (b.broken || id === s.player.holding) continue;
    const box = bodyBox(w, s, id);
    if (!was.some(t => on(box, t)) || bodyGrav(s, id) < 0) continue;
    riders.push({ box, pos: b.pos });
    let d = b.pos[ax] - m.pivot[ax];
    // The notch holds it: a crate that is almost right slides into place.
    if (Math.abs(b.pos[side] - m.pivot[side] - m.side) < 0.6) {
      d = m.notches.reduce((p, n) => (Math.abs(n - d) < Math.abs(p - d) ? n : p));
      for (const [i, to] of [[ax, m.pivot[ax] + d], [side, m.pivot[side] + m.side]] as const) { const g = to - b.pos[i]; b.pos[i] += Math.sign(g) * Math.min(Math.abs(g), 1.2 * TICK); }
    }
    turn += bodyMass(w, s, id) * d; loaded = true;
  }
  // In balance the pin falls in, whoever stands on the plank: nobody has to hurry across.
  const even = loaded && Math.abs(turn) < 1e-6, me = playerBox(s);
  if (s.player.grav > 0 && was.some(t => on(me, t))) { const held = s.player.holding; riders.push({ box: me, pos: s.player.pos }); turn += (PLAYER.mass * s.player.scale ** 3 + (held ? bodyMass(w, s, held) * bodyGrav(s, held) : 0)) * (s.player.pos[ax] - m.pivot[ax]); }

  const to = even || (loaded && Math.abs(turn) < 1e-6) ? 0 : Math.sign(turn), step = 0.7 * TICK;
  st.value += Math.sign(to - st.value) * Math.min(step, Math.abs(to - st.value));
  if (to === 0 && Math.abs(st.value) < 1e-9) { st.value = 0; st.active = true; }
  if (st.value === before && !st.active) return;
  const now = beamBoxes(m, st), top = (list: Box[], b: Box): number => Math.max(...list.filter(t => overlapsOn(b, t, 0) && overlapsOn(b, t, 2)).map(t => t.max[1]));
  const lift = riders.map(r => { const t = top(now, r.box); return Number.isFinite(t) ? t - r.box.min[1] : 0; });
  // What stands partly on the floor cannot sink into it, so the beam stops there.
  const blocked = riders.some((r, i) => lift[i]! < 0 && w.solids.some(b => { const to = { min: [r.box.min[0], r.box.min[1] + lift[i]!, r.box.min[2]] as V3, max: r.box.max }; return overlaps(to, b, 1e-4) && !overlaps(r.box, b, 1e-4); }));
  if (blocked) { st.value = before; st.active = false; return; }
  riders.forEach((r, i) => { r.pos[1] += lift[i]!; });
}

/** At the start the beam lies down on the side of its load. */
export const beamStart = (m: Beam): MechState => ({ active: false, value: m.preload.mass > 0 ? -1 : 0 });
