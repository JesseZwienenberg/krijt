import type { BodyDef, LevelData, Mechanism, Surface, V3, WorldState } from '../contracts';
import { PLAYER } from '../contracts';
import type { Box } from './geom';
import { beamBoxes, beamStart } from './seesaw';

/** A level prepared for the simulation. Never changes while playing. */
export interface World {
  level: LevelData;
  body: Record<string, BodyDef>;
  /** Bodies that obey the laws. */
  bodyIds: string[];
  /** Bodies that only a mechanism moves. For everything else they are walls. */
  driven: string[];
  surface: Record<string, Surface>;
  mech: Record<string, Mechanism>;
  solids: Box[];
  /** What a finger can point at: everything but glass. */
  opaque: Box[];
}

export function compile(level: LevelData): World {
  const byId = <T extends { id: string }>(xs: T[]): Record<string, T> => {
    const out: Record<string, T> = {};
    for (const x of xs) { if (out[x.id]) throw new Error(`${level.id}: duplicate id ${x.id}`); out[x.id] = x; }
    return out;
  };
  const driven = level.mechanisms.flatMap(m => (m.type === 'shy' ? [m.body] : []));
  return { level, body: byId(level.bodies), bodyIds: level.bodies.map(b => b.id).filter(id => !driven.includes(id)), driven, surface: byId(level.surfaces), mech: byId(level.mechanisms), ...split(level) };
}

function split(level: LevelData): { solids: Box[]; opaque: Box[] } {
  const all = level.solids.map(({ min, max, look }) => ({ look, box: { min, max } }));
  return { solids: all.map(a => a.box), opaque: all.filter(a => a.look !== 'glass').map(a => a.box) };
}

/** The beginning of a room. `solved` are the levels that were finished before. */
export function start(w: World, solved: readonly string[] = []): WorldState {
  const l = w.level, a = l.spawn.at, mechs = Object.fromEntries(l.mechanisms.map(m => [m.id, m.type === 'seesaw' ? beamStart(m) : m.type === 'done' && solved.includes(m.level) ? { active: true, value: 1 } : { active: false, value: 0 }]));
  // Doors to which nothing has to be done any more are open when you arrive.
  for (const m of l.mechanisms) if (m.type === 'door' && m.needs.every(n => w.mech[n]!.type === 'done' && mechs[n]!.active)) mechs[m.id] = { active: true, value: 1 };
  return {
    tick: 0,
    player: { pos: [a[0], a[1] + PLAYER.height / 2, a[2]], vel: [0, 0, 0], scale: 1, grav: 1, yaw: l.spawn.yaw, pitch: l.spawn.pitch ?? 0, grounded: true, holding: null },
    bodies: Object.fromEntries(l.bodies.map(b => [b.id, { pos: [...b.at] as V3, vel: [0, 0, 0] as V3, scale: 1, grav: 1 as const, rot: 0, broken: false }])),
    signs: (l.kwastSigns ?? []).map((k, i) => ({ id: i + 1, kind: k.kind, a: k.a, b: k.b ?? null, ink: [0, 0], by: 'kwast' })),
    nextSign: (l.kwastSigns?.length ?? 0) + 1,
    mechs,
    frozen: false,
    solvedAt: null,
    exited: null,
  };
}

export const clone = (s: WorldState): WorldState => ({
  ...s,
  player: { ...s.player, pos: [...s.player.pos], vel: [...s.player.vel] },
  bodies: Object.fromEntries(Object.entries(s.bodies).map(([k, b]) => [k, { ...b, pos: [...b.pos], vel: [...b.vel] }])),
  signs: s.signs.map(g => ({ ...g })),
  mechs: Object.fromEntries(Object.entries(s.mechs).map(([k, m]) => [k, { ...m }])),
});

/** Everything that blocks and does not move by itself: walls, closed doors, unbroken barricades. */
export function statics(w: World, s: WorldState, base: Box[] = w.solids): Box[] {
  let out = base.slice();
  for (const m of w.level.mechanisms) {
    if ((m.type === 'door' && s.mechs[m.id]!.value < 0.6) || (m.type === 'barricade' && !s.mechs[m.id]!.active)) {
      out.push(m);
    }
    if (m.type === 'seesaw') out = out.concat(beamBoxes(m, s.mechs[m.id]!));
  }
  for (const id of w.driven) { const at = s.bodies[id]!.pos, h = w.body[id]!.size; out.push({ min: at.map((n, i) => n - h[i]! / 2) as V3, max: at.map((n, i) => n + h[i]! / 2) as V3 }); }
  return out;
}
