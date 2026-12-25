import type { WorldState } from '../contracts';
import type { Handwriting } from '../render/handwriting';
import { DEFAULTS, type Settings } from '../ui/settings';

/** Everything lives in this browser only. */
export interface Save {
  v: 1;
  level: string;
  state: WorldState | null;
  ink: Handwriting[];
  nextInk: number;
  solved: Record<string, { chalk: number; ink: Handwriting[] }>;
  settings: Settings;
}
const KEY = 'krijt.v1';
export const fresh = (level: string): Save => ({ v: 1, level, state: null, ink: [], nextInk: 1, solved: {}, settings: { ...DEFAULTS } });

export function load(first: string): Save {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Save | null;
    if (s?.v === 1) return { ...fresh(first), ...s, settings: { ...DEFAULTS, ...s.settings } };
  } catch { /* unreadable or no storage: start again */ }
  return fresh(first);
}
export function store(s: Save): void { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage is full or off: the game still plays */ } }
export function wipe(): void { try { localStorage.removeItem(KEY); } catch { /* nothing to remove */ } }
