import type { V3, WorldState } from '../contracts';
import type { Sound } from '../audio/sound';
import type { View } from '../render/view';
import { bodyBox, type World } from '../sim';

const DOWN = 9, JUMP = 5.5;
const ease = (x: number): number => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k); };
const between = (a: V3, b: V3, k: number, hop: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k + Math.sin(k * Math.PI) * hop, a[2] + (b[2] - a[2]) * k];

/** What happens around the last sign: everything comes down, the colour drains, silence, and then a door. It only watches the state, so rewinding undoes it. */
export class Finale {
  private t = -1; private out = -1; private falls: { at: number; near: number }[] = [];
  constructor(private readonly view: View, private readonly sound: Sound, private readonly quake: (force: number, at: V3) => void) {}

  /** A room opens. With a stored state the noise is long over. */
  enter(w: World, s: WorldState): void {
    const gone = this.gone(w, s); this.falls = []; this.t = gone ? 99 : -1; this.out = gone && this.open(w, s) ? 99 : -1;
    this.view.drain = gone ? 1 : 0; if (gone) this.sound.silence(true); if (this.out >= 0) this.sound.outside(true);
  }
  private gone(w: World, s: WorldState): boolean { return w.level.mechanisms.some(m => m.type === 'proof' && s.mechs[m.id]!.active); }
  private open(w: World, s: WorldState): boolean { return s.solvedAt !== null && this.gone(w, s); }
  get over(): boolean { return this.t >= 0; }

  frame(w: World, s: WorldState, dt: number, painted: boolean): void {
    const gone = this.gone(w, s);
    if (!gone) { if (this.t >= 0) { this.t = this.out = -1; this.falls = []; this.view.drain = 0; this.view.catAt(null); this.sound.outside(false); this.sound.silence(false); this.sound.painted = painted; } return; }
    if (this.t < 0) { this.t = 0; this.sound.undone(); this.falls = this.sound.comingDown(DOWN); }
    const was = this.t; this.t += dt; this.view.drain = ease((this.t - 1) / (DOWN - 1));
    for (const f of this.falls) if (f.at > was && f.at <= this.t) {
      const p = s.player.pos, a = f.at * 7.3, { min, max } = w.level.bounds, at: V3 = [Math.max(min[0] + 0.5, Math.min(max[0] - 0.5, p[0] + Math.sin(a) * 3)), max[1] - 0.1, Math.max(min[2] + 0.5, Math.min(max[2] - 0.5, p[2] + Math.cos(a) * 3))];
      this.view.plaster.emit(at, 0.8, 0.5, 0.03, Math.round(10 + 40 * f.near), 1.4); this.quake(0.25 + f.near * 0.5, p);
    }
    if (was < DOWN + 1 && this.t >= DOWN + 1) this.sound.silence(true);
    const open = this.open(w, s);
    if (!open) { if (this.out >= 0) { this.out = -1; this.sound.outside(false); } this.walk(w, s); return; }
    if (this.out < 0) { this.out = 0; this.sound.outside(true); }
    this.out += dt; this.walk(w, s);
  }

  /** When the worst is over Lemma jumps on top of the stairs that you made, right under the door, and waits there. As soon as the door opens she runs ahead, down the road, to the gate. */
  private walk(w: World, s: WorldState): void {
    const cat = w.level.cat, exit = w.level.exits.find(x => x.to === 'credits'), door = w.level.mechanisms.find(m => m.type === 'door'); if (!cat || !exit || door?.type !== 'door' || this.t < JUMP) return;
    const y = exit.min[1], z = door.max[2], tops = w.bodyIds.map(id => bodyBox(w, s, id)).filter(b => b.min[0] < 0.35 && b.max[0] > 0.35 && b.min[2] < z + 0.6).map(b => b.max[1]);
    if (!tops.length && this.out < 0) { this.view.catAt(null); return; }
    const step: V3 = [0.35, tops.length ? Math.max(...tops) : y, z + 0.3];
    if (this.out < 0) { this.view.catAt(between(cat.at, step, ease((this.t - JUMP) / 0.6), 0.5)); return; }
    const run: [number, V3][] = [[0.05, step], [0.22, [0.5, y, z - 1.2]], [0.45, [0.8, y, z - 3.4]], [0.8, [1.3, y, z - 6.6]], [1.4, [2.4, y - 0.15, z - 9.3]], [2.5, [2.1, y - 0.15, z - 12.6]]];
    const n = Math.max(0, Math.min(run.length - 2, run.findLastIndex(r => r[0] <= this.out))), [t0, a] = run[n]!, [t1, b] = run[n + 1]!;
    this.view.catAt(between(a, b, Math.max(0, Math.min(1, (this.out - t0) / (t1 - t0))), 0.04));
  }
}
