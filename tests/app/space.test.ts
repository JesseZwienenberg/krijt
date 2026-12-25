import { describe, expect, it } from 'vitest';
import { breaths, ways, type Ear, type Opening } from '../../src/audio/space';

const ear: Ear = { pos: [0, 1.6, 0], right: [1, 0, 0] };
const mouth = (at: Opening['at'], out: Opening['out'], scale: 1 | 2 = 1): Opening => ({ at, out, scale, size: [1.3 * scale, 2.2 * scale] });

describe('sound in a room', () => {
  it('gets softer with distance and comes from the right side', () => {
    const near = ways(ear, [2, 1.6, 0], [])[0]!, far = ways(ear, [-12, 1.6, 0], [])[0]!;
    expect(near.gain).toBeGreaterThan(far.gain); expect(near.pan).toBeGreaterThan(0.5); expect(far.pan).toBeLessThan(-0.5); expect(near.pitch).toBe(1);
  });
  it('is not in one ear when it is inside your head', () => { expect(ways(ear, [0, 1.6, 0.1], [])[0]!.pan).toBe(0); });
});
describe('sound through a doorway', () => {
  // One mouth just left of the listener, the other one far away next to the sound.
  const a = mouth([-2, 1.1, 0], [1, 0, 0]), b = mouth([60, 1.1, 0], [0, 0, 1]), at: [number, number, number] = [60, 1.1, 2];
  it('is loud and comes from the mouth beside you', () => {
    const w = ways(ear, at, [[a, b]]); expect(w[0]!.pan).toBeLessThan(-0.5); expect(w[0]!.gain).toBeGreaterThan(0.6);
  });
  it('works in both directions', () => { expect(ways(ear, at, [[b, a]])).toEqual(ways(ear, at, [[a, b]])); });
  it('does not go through the back of a mouth', () => { expect(ways(ear, [60, 1.1, -2], [[a, b]]).every(w => w.gain < 0.05)).toBe(true); });
  it('is an octave lower when the world behind it looks twice as big, and higher the other way round', () => {
    expect(ways(ear, at, [[{ ...a, scale: 2 }, b]])[0]!.pitch).toBe(0.5); expect(ways(ear, at, [[a, { ...b, scale: 2 }]])[0]!.pitch).toBe(2);
  });
  it('lets you hear the air on the other side, more when you stand close', () => {
    const [here, there] = breaths(ear, [[a, b]]); expect(here!.gain).toBeGreaterThan(0.4); expect(there!.gain).toBe(0);
    expect(breaths({ ...ear, pos: [3, 1.6, 0] }, [[a, b]])[0]!.gain).toBeLessThan(here!.gain);
  });
});
