import type { V3, WorldState } from '../contracts';
import { mouthOn, type Mouth, type World } from '../sim';

/** Where the player listens: the position of the head and the direction of the right ear. */
export interface Ear { pos: V3; right: V3 }
/** One way for a sound to reach the ear. `pitch` below 1 makes the source sound bigger, `air` is the highest frequency that survives. */
export interface Way { gain: number; pan: number; pitch: number; air: number }
export type Opening = Pick<Mouth, 'at' | 'out' | 'scale' | 'size'>;

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const fade = (d: number): number => 1 / (1 + (d / 9) ** 2);
/** Never fully in one ear: many people play with the speaker of the phone. */
const pan = (ear: Ear, at: V3): number => { const d = sub(at, ear.pos), l = Math.hypot(...d); return l < 0.3 ? 0 : (0.75 * dot(d, ear.right)) / l; };

/** The two mouths of every finished doorway. */
export function doorways(w: World, s: WorldState): [Opening, Opening][] {
  const out: [Opening, Opening][] = [];
  for (const g of s.signs) {
    if (g.kind !== 'equals' || g.a.on !== 'surface' || g.b?.on !== 'surface') continue;
    const a = w.surface[g.a.id], b = w.surface[g.b.id];
    if (a && b) out.push([mouthOn(s, a, g.a, g.id, 0), mouthOn(s, b, g.b, g.id, 1)]);
  }
  return out;
}

/** How a sound at `at` reaches the ear: straight, and through every doorway. Loudest first. */
export function ways(ear: Ear, at: V3, pairs: readonly [Opening, Opening][]): Way[] {
  const direct = Math.hypot(...sub(at, ear.pos)), out: Way[] = [{ gain: fade(direct), pan: pan(ear, at), pitch: 1, air: Math.max(2500, 18000 - 700 * direct) }];
  for (const [a, b] of pairs) for (const [near, far] of [[a, b], [b, a]] as const) {
    const toEar = sub(ear.pos, near.at), toSound = sub(at, far.at);
    // A doorway only opens to the front.
    if (dot(toEar, near.out) <= 0 || dot(toSound, far.out) <= 0) continue;
    // Seen through a doorway to a smaller world, everything is bigger, further away and lower. The same goes for its sound.
    const k = near.scale / far.scale, d = Math.hypot(...toEar) + Math.hypot(...toSound) * k;
    out.push({ gain: 0.85 * fade(d), pan: pan(ear, near.at), pitch: 1 / k, air: Math.max(1200, 9000 - 600 * d) });
  }
  return out.filter(w => w.gain > 0.02).sort((p, q) => q.gain - p.gain).slice(0, 3);
}

/** How much of the air on the other side you hear, per mouth. */
export function breaths(ear: Ear, pairs: readonly [Opening, Opening][]): Way[] {
  return pairs.flatMap(([a, b]) => ([[a, b], [b, a]] as const).map(([near, far]) => {
    const d = Math.hypot(...sub(ear.pos, near.at)), front = dot(sub(ear.pos, near.at), near.out) > 0;
    return { gain: front ? near.scale / (1 + (d / 2.2) ** 2) : 0, pan: pan(ear, near.at), pitch: far.scale / near.scale, air: 6000 };
  }));
}
