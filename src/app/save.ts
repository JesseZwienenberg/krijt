import type { LevelData, WorldState } from '../contracts';
import type { Handwriting } from '../render/handwriting';
import { DEFAULTS, type Settings } from '../ui/settings';

/** Everything lives in this browser only. */
export interface Save {
  v: 1;
  level: string;
  state: WorldState | null;
  ink: Handwriting[];
  nextInk: number;
  solved: Record<string, Solved>;
  /** Lines of the proof that were written while you watched. */
  proof: number;
  /** Drawings found in the margins. */
  notes: string[];
  /** What the guide does not have to explain again. */
  learned: string[];
  settings: Settings;
}
/** `own` is set once the player has solved it in a way that is not the reference. */
export interface Solved { chalk: number; ink: Handwriting[]; own?: boolean }
const KEY = 'krijt.v1';
export const fresh = (level: string): Save => ({ v: 1, level, state: null, ink: [], nextInk: 1, solved: {}, proof: 0, notes: [], learned: [], settings: { ...DEFAULTS } });

export function load(first: string): Save {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Save | null;
    if (s?.v === 1) return { ...fresh(first), ...s, settings: { ...DEFAULTS, ...s.settings } };
  } catch { /* unreadable or no storage: start again */ }
  return fresh(first);
}
export function store(s: Save): void { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage is full or off: the game still plays */ } }
export function wipe(): void { try { localStorage.removeItem(KEY); } catch { /* nothing to remove */ } }

const same = (a: object, ids: string[]): boolean => { const k = Object.keys(a); return k.length === ids.length && ids.every(i => k.includes(i)); };
/** Whether a stored attempt still belongs to this room. After an update a room may have changed: then it starts again, and progress stays. */
export function fits(l: LevelData, s: WorldState | null): s is WorldState {
  try {
    if (!s || s.exited || !same(s.bodies, l.bodies.map(b => b.id)) || !same(s.mechs, l.mechanisms.map(m => m.id))) return false;
    const there = (t: WorldState['signs'][number]['a'] | null): boolean => !t || (t.on === 'surface' ? l.surfaces : l.bodies).some(x => x.id === t.id);
    return s.signs.every(g => there(g.a) && there(g.b)) && [...s.player.pos, ...Object.values(s.bodies).flatMap(b => b.pos)].every(n => typeof n === 'number' && Number.isFinite(n));
  } catch { return false; }
}
