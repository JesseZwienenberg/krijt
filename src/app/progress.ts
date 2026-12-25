import type { Command, LevelData, SignKind, SignState } from '../contracts';
import type { Solution } from '../content/solutions';
import type { RoomRow } from '../ui/hud';
import type { Save } from './save';

/** A room is open when it is solved, when you are in it, or when the one before it is solved. The first one always is. */
export function rooms(levels: readonly LevelData[], save: Pick<Save, 'solved' | 'level'>): RoomRow[] {
  return levels.map((l, i) => {
    const s = save.solved[l.id];
    return { id: l.id, title: l.title, room: l.room, open: !!s || i === 0 || l.id === save.level || !!save.solved[levels[i - 1]!.id], here: l.id === save.level, record: l.record, ...(s ? { chalk: s.chalk, own: !!s.own } : {}) };
  });
}

type Mark = { kind: SignKind; at: string[] };
const key = (signs: Mark[]): string => signs.map(g => `${g.kind}:${[...g.at].sort().join('=')}`).sort().join(' ');

/** Which signs stand where at the end of a reference solution. */
export function endOf(l: LevelData, sol: Pick<Solution, 'commands'>): string {
  const signs = new Map<number, Mark>(); let next = (l.kwastSigns?.length ?? 0) + 1;
  for (const c of [...sol.commands].sort((a, b) => a.at - b.at).map(x => x.c as Command)) {
    if (c.t === 'write') {
      const half = c.kind === 'equals' ? [...signs.values()].find(g => g.kind === 'equals' && g.at.length === 1) : undefined;
      if (half) half.at.push(c.target.id); else signs.set(next++, { kind: c.kind, at: [c.target.id] });
    } else if (c.t === 'erase') signs.delete(c.sign);
    else if (c.t === 'move') { const g = signs.get(c.sign); if (g) g.at[c.which] = c.target.id; }
  }
  return key([...signs.values()]);
}
/** True when the player's signs differ from every reference solution of this room. */
export function ownWay(l: LevelData, solutions: readonly Solution[], signs: readonly SignState[]): boolean {
  const refs = solutions.filter(s => s.level === l.id); if (!refs.length) return false;
  const mine = key(signs.filter(g => g.by === 'player').map(g => ({ kind: g.kind, at: [g.a.id, ...(g.b ? [g.b.id] : [])] })));
  return !refs.some(r => endOf(l, r) === mine);
}
