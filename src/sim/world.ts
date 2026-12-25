import type { BodyDef, LevelData, Mechanism, Surface, V3, WorldState } from '../contracts';
import { PLAYER } from '../contracts';
import type { Box } from './geom';

/** A level prepared for the simulation. Never changes while playing. */
export interface World {
  level: LevelData;
  body: Record<string, BodyDef>;
  bodyIds: string[];
  surface: Record<string, Surface>;
  mech: Record<string, Mechanism>;
  solids: Box[];
}

export function compile(level: LevelData): World {
  const byId = <T extends { id: string }>(xs: T[]): Record<string, T> => {
    const out: Record<string, T> = {};
    for (const x of xs) { if (out[x.id]) throw new Error(`${level.id}: duplicate id ${x.id}`); out[x.id] = x; }
    return out;
  };
  return { level, body: byId(level.bodies), bodyIds: level.bodies.map(b => b.id), surface: byId(level.surfaces), mech: byId(level.mechanisms), solids: level.solids.map(({ min, max }) => ({ min, max })) };
}

export function start(w: World): WorldState {
  const l = w.level, a = l.spawn.at;
  return {
    tick: 0,
    player: { pos: [a[0], a[1] + PLAYER.height / 2, a[2]], vel: [0, 0, 0], scale: 1, grav: 1, yaw: l.spawn.yaw, pitch: l.spawn.pitch ?? 0, grounded: true, holding: null },
    bodies: Object.fromEntries(l.bodies.map(b => [b.id, { pos: [...b.at] as V3, vel: [0, 0, 0] as V3, scale: 1, grav: 1 as const, rot: 0, broken: false }])),
    signs: (l.kwastSigns ?? []).map((k, i) => ({ id: i + 1, kind: k.kind, a: k.a, b: k.b ?? null, ink: [0, 0], by: 'kwast' })),
    nextSign: (l.kwastSigns?.length ?? 0) + 1,
    mechs: Object.fromEntries(l.mechanisms.map(m => [m.id, { active: false, value: 0 }])),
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
export function statics(w: World, s: WorldState): Box[] {
  let out = w.solids;
  for (const m of w.level.mechanisms) {
    if ((m.type === 'door' && s.mechs[m.id]!.value < 0.6) || (m.type === 'barricade' && !s.mechs[m.id]!.active)) {
      if (out === w.solids) out = w.solids.slice();
      out.push(m);
    }
  }
  return out;
}
