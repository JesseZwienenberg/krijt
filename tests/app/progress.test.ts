import { describe, expect, it } from 'vitest';
import type { LevelData, SignState } from '../../src/contracts';
import { rooms } from '../../src/app/progress';
import { fits } from '../../src/app/save';
import { LEVELS } from '../../src/content';
import { compile, start } from '../../src/sim';

const l = LEVELS[0]!, body = (id: string) => ({ on: 'body', id, face: '+z', u: 0, v: 0 }) as const, sign = (kind: SignState['kind'], a: string, b?: string): SignState => ({ id: 1, kind, a: body(a), b: b ? body(b) : null, ink: [1, 0], by: 'player' });

describe('a stored attempt', () => {
  const s = (): ReturnType<typeof start> => start(compile(l));
  it('is taken up again when it belongs to the room', () => { expect(fits(l, s())).toBe(true); expect(fits(l, JSON.parse(JSON.stringify(s())))).toBe(true); });
  it('is dropped when the room has changed or the data is broken', () => {
    expect(fits({ ...l, bodies: [] }, s())).toBe(false); expect(fits(l, null)).toBe(false); expect(fits(l, {} as never)).toBe(false);
    const lost = s(); lost.signs = [sign('minus', 'gone')]; expect(fits(l, lost)).toBe(false);
    const nan = s(); nan.player.pos[1] = NaN; expect(fits(l, JSON.parse(JSON.stringify(nan)))).toBe(false);
  });
});
describe('the list of rooms', () => {
  const three = ['a', 'b', 'c'].map(id => ({ ...l, id }) as LevelData);
  it('opens the room after a solved one and no further', () => { expect(rooms(three, { level: 'a', solved: {} }).map(r => r.open)).toEqual([true, false, false]); expect(rooms(three, { level: 'b', solved: { a: { chalk: 1, ink: [] } } }).map(r => r.open)).toEqual([true, true, false]); });
});
