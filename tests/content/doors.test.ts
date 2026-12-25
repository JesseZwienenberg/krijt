import { expect, it } from 'vitest';
import type { LevelData } from '../../src/contracts';
import { LEVELS } from '../../src/content';
import { Pilot } from '../../src/content/pilot';

const doors = LEVELS.flatMap(l => l.mechanisms.filter(m => m.type === 'door').map(m => ({ id: l.id, l, m })));

it('every room has a door', () => expect(new Set(doors.map(d => d.id)).size).toBe(LEVELS.length));
it.each(doors.flatMap(d => [0.5, 1].map(size => ({ ...d, size }))))('$id: whoever walks straight at the frame slides through the door, at size $size', ({ l, m, size }) => {
  const x = (m.min[0] + m.max[0]) / 2, y = m.min[1], z = m.max[2], half = (m.max[0] - m.min[0]) / 2;
  // The open door, with a floor in front of it, also where a lift or a platform belongs.
  const open: LevelData = { ...l, bodies: [], kwastSigns: [], mechanisms: l.mechanisms.filter(q => q.type === 'button' || q.type === 'zone'), solids: [...l.solids, { look: 'none', min: [x - half - 1, y - 0.3, z + 0.16], max: [x + half + 1, y, z + 1.6] }] };
  for (const off of [-half - 0.05, -half + 0.1, 0, half - 0.1, half + 0.05, ...(size < 1 ? [-half - 0.15, half + 0.15] : [])]) {
    const p = new Pilot(open); p.s.player.scale = size; p.s.player.pos = [x + off, y + 0.85 * size, z + 0.9]; p.face(0);
    for (let i = 0; i < 180 / size && !p.s.exited; i++) p.tick({ move: [0, 1] });
    expect(p.s.exited, `${off.toFixed(2)} beside the middle`).toBe('out');
  }
});
