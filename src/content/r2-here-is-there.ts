import type { LevelData } from '../contracts';
import { box, doorHole, EAST, prop, THICK as T, wall, wayOut, WEST, windows } from './build';

/**
 * 5. Here Is There. Idea: a wall and a ceiling are both just surfaces.
 * The platform behind glass has no paper but its ceiling. You leave the button, so something else has to stay on it.
 */
const W = 3.2, H = 4.6, Z0 = -7.2, Z1 = 4, G = -1.4, P = 1;
const out = wayOut(1.3, P, Z0, 'r2-endless-fall', ['button']), win = windows(-1, -W, 2.5, [0, 2.6], { radiator: true });

export const hereIsThere: LevelData = {
  id: 'r2-here-is-there', room: 2, title: 'Here Is There', chalk: 1, record: 1, signs: ['minus', 'equals'],
  spawn: { at: [-0.6, 0, 3], yaw: -0.15, pitch: 0.08 },
  bounds: { min: [-W, 0, Z0], max: [W, H, Z1] },
  solids: [
    box('floor', [-W - T, -T, Z0 - T], [W + T, 0, Z1 + T]), box('ceiling', [-W - T, H, Z0 - T], [W + T, H + T, Z1 + T]),
    box('tiles', [-W, 0, Z0], [W, P, G - 0.1]), box('glass', [-W, P, G - 0.1], [W, H, G]), box('tiles', [-W, 0, G - 0.1], [W, P, G]),
    ...wall('z', [-W - T, -W], Z0 - T, Z1 + T, 0, H, win.holes), ...win.panes,
    ...wall('z', [W, W + T], Z0 - T, Z1 + T, 0, H),
    ...wall('x', [Z1, Z1 + T], -W, W, 0, H), ...wall('x', [Z0 - T, Z0], -W, W, 0, H, [doorHole(1.3, P)]),
    box('none', [-W, P, -6.9], [-W + 0.4, P + 2.2, -4.5]), box('none', [-1.9, 0, 3.55], [0.3, 0.9, Z1]),
    ...out.solids,
  ],
  surfaces: [
    { id: 'wall', at: [W, 1.5, 1.2], normal: '-x', up: '+y', size: [2.4, 2.8] },
    { id: 'ceiling', at: [0.2, H, -3.7], normal: '-y', up: '-z', size: [2.2, 3] },
  ],
  bodies: [{ id: 'crate', look: 'crate', at: [-1.5, 0.4, 0.6], size: [0.8, 0.8, 0.8], mass: 1, writable: true }],
  mechanisms: [{ type: 'button', id: 'button', at: [-1.7, P, -4.6], normal: '+y', size: [0.9, 0.9], mass: 1 }, out.door],
  exits: [out.exit], solvedBy: 'button',
  dressing: [
    ...win.props, prop('labbench', [-0.8, 0, Z1 - 0.05], Math.PI, { w: 2.1 }), prop('flasks', [-0.6, 0.9, 3.75], Math.PI),
    prop('bookwall', [-W, P, -5.7], EAST, { w: 2.4, h: 3, ladder: false }), prop('orrery', [2.55, P, -6.4], 0),
    prop('cardindex', [W, P, -4.4], WEST), prop('map', [W, 2.2, 3.2], WEST), prop('clock', [-0.6, 3.9, Z0], 0),
    prop('lamp', [-1.6, H, -5.6], 0, { drop: 0.8 }), prop('lamp', [0, H, 2.2], 0, { drop: 0.9 }), prop('beam', [0, H, 0.2], 0, { w: 2 * W }),
    prop('papers', [0.8, 0, 1.6], 0, { n: 10, w: 1.6, d: 3, seed: 9 }), prop('cradle', [2.4, 0, 3.4], 0.4),
  ],
  sun: [0.66, -0.66, -0.3],
  board: { at: [-0.75, P + 1.5, Z0 + 0.05], normal: '+z', size: [1.3, 1.2], text: ['A crate on the', 'button opens', 'the door.'], hints: ['The button behind the glass opens the door. Something heavy has to stay on it, and you cannot walk there.', 'An = on two papers makes them one opening. There is one paper behind the glass: on the ceiling.', 'Write = on the wall beside you and = on that ceiling. Pick up the crate and walk into the wall.'] },
  cat: { at: [2.4, P, -2.4], ry: 0.2 },
};
