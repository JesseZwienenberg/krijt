import type { SimEvent, V3, WorldState } from '../contracts';
import { bodyMass, type World } from '../sim';
import { breaths, doorways, ways, type Ear, type Opening } from './space';
import type { Sound } from './sound';

/** Turns what happens in the simulation into sound, at the place where it happens and through every open doorway. */
export class Ears {
  private ear: Ear = { pos: [0, 0, 0], right: [1, 0, 0] }; private pairs: [Opening, Opening][] = []; private moving = false;
  constructor(private readonly sound: Sound) {}

  hear(e: SimEvent, w: World, s: WorldState): void {
    const o = this.sound, at = (p: V3, make: () => void): void => o.from(ways(this.ear, p, this.pairs), make), body = (id: string): V3 => s.bodies[id]?.pos ?? s.player.pos;
    switch (e.t) {
      case 'wrote': if (e.complete) o.law(e.kind, s.signs.filter(g => g.id !== e.sign && g.by === 'player').map(g => g.kind)); else o.half(); break;
      case 'erased': o.erase(); break;
      case 'moved': o.tock(); break;
      case 'refused': o.refused(); break;
      case 'landed': {
        // Your own feet have no direction.
        if (e.who === 'player') o.thud(e.speed, 2 * s.player.scale ** 3); else at(e.at, () => o.thud(e.speed, bodyMass(w, s, e.who)));
        break;
      }
      case 'mech': {
        const m = w.mech[e.id]; if (!m) break;
        if (m.type === 'button') { at(m.at, () => o.button(e.active)); o.buzz(15); }
        else if (m.type === 'door') at([0, 1, 2].map(i => (m.min[i]! + m.max[i]!) / 2) as V3, () => o.door(e.active));
        else if (m.type === 'seesaw' && e.active) at(m.pivot, () => o.settle());
        break;
      }
      case 'broke': { const m = w.mech[e.id]; at(m && 'min' in m ? ([0, 1, 2].map(i => (m.min[i]! + m.max[i]!) / 2) as V3) : body(e.id), () => o.crash(e.speed)); break; }
      case 'picked': o.pick(true); break;
      case 'dropped': o.pick(false); break;
      case 'passed': if (e.who === 'player') o.pass(e.scale, e.flipped, true); else at(body(e.who), () => o.pass(e.scale, e.flipped, false)); break;
      case 'flipped': o.turn(); break;
      case 'solved': o.solved(s.signs.filter(g => g.by === 'player').map(g => g.kind)); break;
      default: break;
    }
  }

  /** Once per frame. `still` while time does not run forward. */
  frame(w: World, s: WorldState, ear: Ear, still: boolean): void {
    this.ear = ear; this.pairs = doorways(w, s); this.sound.breathe(breaths(ear, this.pairs));
    let speed = s.player.grounded ? 0 : Math.abs(s.player.vel[1]), way = ways(ear, ear.pos, [])[0]!, loud = speed * way.gain, rail = 0;
    for (const id of w.bodyIds) {
      const b = s.bodies[id]!; if (b.broken || id === s.player.holding) continue;
      const v = Math.hypot(...b.vel);
      if (w.body[id]!.rail) { rail = Math.max(rail, Math.abs(b.vel[1])); continue; }
      if (v < 3) continue;
      const best = ways(ear, b.pos, this.pairs)[0]; if (best && v * best.gain > loud) { loud = v * best.gain; speed = v; way = best; }
    }
    this.sound.rushing(still ? 0 : speed, way); this.sound.rope(still ? 0 : rail);
    if (!still) { if (this.moving && rail < 0.02) this.sound.settle(); this.moving = rail > 0.25 || (this.moving && rail >= 0.02); }
  }
}
