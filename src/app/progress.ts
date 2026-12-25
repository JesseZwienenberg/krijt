import type { LevelData } from '../contracts';
import type { RoomRow } from '../ui/hud';
import type { Save } from './save';

/** A room is open when it is solved, when you are in it, or when the one before it is solved. The first one always is. */
export function rooms(levels: readonly LevelData[], save: Pick<Save, 'solved' | 'level'>): RoomRow[] {
  return levels.map((l, i) => {
    const s = save.solved[l.id];
    return { id: l.id, title: l.title, room: l.room, open: !!s || i === 0 || l.id === save.level || !!save.solved[levels[i - 1]!.id], here: l.id === save.level, record: l.record, ...(s ? { chalk: s.chalk, own: !!s.own } : {}) };
  });
}
