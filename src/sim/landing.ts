import type { V3, WorldState } from '../contracts';
import { carryAt } from './commands';
import { Space } from './doors';
import { boxAt, overlaps, type Box } from './geom';
import { bodyBox, bodyGrav, bodyHalf, bodyScale, playerBox } from './laws';
import type { World } from './world';

const FAR = 30;

/** Where the thing in your hands comes to stand when you let go of it now, or null when nothing would stop it or there is no room. `up` is true when it falls up. */
export function landing(w: World, s: WorldState): { box: Box; up: boolean } | null {
  const id = s.player.holding; if (!id) return null;
  const sp = new Space(w, s), half = bodyHalf(w.body[id]!, s.bodies[id]!, bodyScale(s, id)), at = carryAt(w, s, id, sp).pos, me = playerBox(s), box = boxAt(at, half);
  if (overlaps(box, me, 1e-4)) return null;
  const up = bodyGrav(s, id) < 0, others = [{ id: 'player', box: me }, ...w.bodyIds.filter(o => o !== id && !s.bodies[o]!.broken).map(o => ({ id: o, box: bodyBox(w, s, o) }))];
  const d = sp.move(id, box, 1, up ? FAR : -FAR, others); if (Math.abs(d) >= FAR) return null;
  return { box: boxAt([at[0], at[1] + d, at[2]] as V3, half), up };
}
