import { describe, expect, it } from 'vitest';
import type { WorldState } from '../../src/contracts';
import { levelById } from '../../src/content';
import { paper, Pilot, thing } from '../../src/content/pilot';
import { sees } from '../../tools/solver/search';

/** The obvious attempt at each puzzle fails, and it fails in a way that says why. */
const at = (id: string): Pilot => new Pilot(levelById(id)!);
const NORTH = 0, EAST = -Math.PI / 2;
/** Holds the stick forward for a while. */
const press = (p: Pilot, yaw: number, ticks: number): Pilot => { p.face(yaw); for (let i = 0; i < ticks && !p.s.exited; i++) p.tick({ move: [0, 1] }); return p; };
const feet = (s: WorldState): number => s.player.pos[1] - 0.85 * s.player.scale;

describe('Joint Effort', () => {
  it('a table alone does not lift you, and flies up without you', () => {
    const p = at('r1-joint-effort').walk(1.4, 2.4).walk(1.4, -1.8).walk(0, -1.8).write('minus', thing('table', '+y')).wait(120);
    expect(feet(p.s)).toBeCloseTo(0.03, 2);
    p.walk(0, 1.6).wait(120);
    expect(p.s.bodies.table!.pos[1]).toBeGreaterThan(5);
  });
  it('a crate alone does not lift the table', () => { const p = at('r1-joint-effort').write('minus', thing('crate')).wait(120); expect(p.s.bodies.table!.pos[1]).toBeCloseTo(-0.045, 2); });
});

describe('The Umbrella', () => {
  it.each([[false], [true]])('you fall short without a sign (with the crate: %s)', carry => {
    const p = at('r1-umbrella');
    if (carry) p.walk(-1.1, 1.8).toward(-1.1, 0.5).pick('crate').walk(0, 2.4); else p.walk(0, 3);
    press(p, NORTH, 240);
    expect(feet(p.s)).toBeCloseTo(-4.6, 2);
    expect(p.had('solved')).toBe(false);
  });
  it('the crate alone does not reach the other side, whenever you let go of it', () => {
    let far = 0;
    for (let n = 0; n < 75; n++) {
      const p = at('r1-umbrella').walk(-1.1, 1.8).toward(-1.1, 0.5).pick('crate').walk(0, 2.4).face(0).until(s => s.player.pos[2] < 0.5, 200, { move: [0, 1] });
      for (let i = 0; i < n; i++) p.tick({ move: [0, 1] });
      // Against the wall of the pit there may be no room to let go.
      if (p.s.player.holding) p.tick({ commands: [{ t: 'context' }] });
      if (p.s.player.holding) continue;
      p.wait(150); const [, y, z] = p.s.bodies.crate!.pos; far = Math.min(far, z); expect(y, `let go after ${n}`).not.toBeCloseTo(-2.5, 1);
    }
    expect(far).toBeLessThan(-3);
  });
  it('the trench leads out of the pit', () => {
    const p = at('r1-umbrella').walk(0, 3); press(p, NORTH, 240);
    p.walk(2.6, -0.6).walk(2.6, 5);
    expect(feet(p.s)).toBeCloseTo(0, 2);
  });
});

describe('Equilibrium', () => {
  it('riding past the door does not open it', () => {
    const p = at('r1-equilibrium').walk(-0.2, -1.1).write('minus', thing('trunk')); press(p, NORTH, 700);
    expect(p.s.exited).toBeNull();
  });
  it('riding past the door does not let you out, from wherever and whenever you push, up or down', () => {
    for (const x of [-0.45, -0.2, 0.2]) for (const start of [0, 60, 120, 150, 180, 210, 240]) {
      const p = at('r1-equilibrium').walk(x, 0.6).write('minus', thing('trunk')).wait(start); press(p, NORTH, 400);
      expect(p.s.exited, `up, x ${x}, after ${start}`).toBeNull();
      p.write('minus', thing('four')).erase(1); press(p, NORTH, 500);
      expect(p.s.exited, `down, x ${x}, after ${start}`).toBeNull();
    }
  });
  it('gliding through does not open the door or solve the room, and a stop anywhere in the zone lets you out', () => {
    let good = 0;
    for (let n = 100; n < 200; n += 2) {
      const p = at('r1-equilibrium').walk(0, 0.4).write('minus', thing('trunk')).wait(n).erase(1);
      for (let i = 0; i < 300; i++) { p.wait(1); if (p.had('solved') || p.s.mechs.door!.active) expect(Math.abs(p.s.bodies.mine!.vel[1]), `wiped after ${n}, open after ${i}`).toBeLessThan(0.05); }
      const off = p.s.bodies.mine!.pos[1] - 3.52, open = Math.abs(off) < 0.41;
      if (Math.abs(Math.abs(off) - 0.42) > 0.02) expect(p.s.mechs.door!.active, `stops at ${off.toFixed(2)}`).toBe(open);
      expect(p.had('solved')).toBe(p.s.mechs.door!.active);
      if (p.s.mechs.door!.active) { good++; p.leave(0, -3.8); }
    }
    // Every two ticks: at least 0.65 s in which wiping works, without stopping time.
    expect(good).toBeGreaterThan(19);
  });
  it('from the top there is a way back down', () => {
    const p = at('r1-equilibrium').write('minus', thing('trunk')).wait(600).erase(1).wait(60);
    expect(p.s.bodies.mine!.pos[1]).toBeCloseTo(7.18, 2);
    p.write('minus', thing('four')).until(s => s.bodies.mine!.pos[1] < 4.24).erase(2).wait(200);
    expect(p.s.mechs.door!.active).toBe(true);
  });
});

it('Here Is There: the button closes again when you walk off it', () => {
  const p = at('r2-here-is-there').write('equals', paper('wall'), paper('ceiling')).walk(4, 1.2).until(s => s.player.grounded).walk(-1.6, -4.6).wait(90);
  expect(p.s.mechs.door!.active).toBe(true);
  p.walk(1.3, -6); press(p, NORTH, 200);
  expect(p.s.exited).toBeNull();
});

it('The Endless Fall: one fall is not enough', () => {
  const p = at('r2-endless-fall').walk(-2.9, -0.5).toward(-2.9, -1.7).pick('crate').write('equals', paper('ceiling'), paper('floor')).walk(-2.15, 0).face(EAST).drop();
  p.until(s => s.bodies.crate!.vel[1] < -11).move(p.sign('equals'), 0, paper('wall', 0, -0.5)).wait(120);
  expect(p.had('broke')).toBe(false);
});

it('The Endless Fall: a crate that is fast enough breaks the planks, wherever the signs are on their papers', () => {
  for (const u of [-1, 0, 1]) for (const v of [-1.5, 0, 1.5]) for (const speed of [18.2, 23, 28]) {
    const p = at('r2-endless-fall').walk(-2.9, -0.5).toward(-2.9, -1.7).pick('crate').write('equals', paper('floor', u / 2, v / 2), paper('ceiling', -u / 2, -v / 2)).walk(-2.15, 0).face(EAST).drop();
    p.until(s => s.bodies.crate!.vel[1] < -speed).move(p.sign('equals'), 1, paper('wall', u / 2, v)).wait(120);
    expect(p.had('broke'), `u ${u}, v ${v}, ${speed} m/s`).toBe(true);
  }
});

it('Twins: one push is 2 m, and that is not enough', () => {
  const p = at('r2-twins').walk(-0.3, 1.38).write('equals', thing('mine'), thing('twin', '-x')).walk(-0.3, -3, { push: true }).wait(60);
  expect(p.s.bodies.twin!.pos[2]).toBeGreaterThan(1.4 - 2.3);
  expect(p.s.mechs.button!.active).toBe(false);
});

describe('Ballast', () => {
  it('hovers with you, sinks with a crate', () => {
    const p = at('r2-ballast').write('equals', thing('platform', '+y'), thing('trunk')).write('minus', thing('trunk')).until(s => s.bodies.platform!.pos[1] > -0.09).walk(0, -2).wait(120);
    expect(p.s.bodies.platform!.pos[1]).toBeCloseTo(-0.08, 2);
  });
  it('hangs still for as long as you like, and stopping about at the gate is enough', () => {
    for (let y = -4.6; y <= -2.4; y += 0.2) {
      const p = at('r2-ballast').walk(0, -0.75).write('equals', thing('platform', '+y', 0, 0.55)).walk(0.8, 1.2).write('equals', thing('trunk')).write('minus', thing('trunk')).until(s => s.bodies.platform!.pos[1] > -0.09);
      p.walk(0, 1.4).walk(-1.6, 1.4).toward(-1.7, 0.4).pick('crate').walk(0, 0.2).walk(0, -1.4).face(0).until(s => s.mechs.key!.active).wait(20);
      expect(p.had('solved'), 'the key only opens the gate').toBe(false);
      p.write('minus', thing('crate')).until(s => s.bodies.platform!.pos[1] > y).drop().wait(240);
      const h = p.s.bodies.platform!.pos[1]; p.wait(1200); expect(p.s.bodies.platform!.pos[1]).toBeCloseTo(h, 4);
      p.leave(0, -5.2); expect(p.had('solved')).toBe(true);
    }
  });
  it('the key needs more than you', () => { const p = at('r2-ballast').walk(0, 0).walk(0, -2, { limit: 2000 }).wait(120); expect(feet(p.s)).toBeLessThan(-6); expect(p.s.mechs.key!.active).toBe(false); });
});

describe('The Seesaw', () => {
  it('is no bridge while it leans', () => {
    const p = at('r3-seesaw').walk(-0.9, 1.2);
    p.walk(0, 0.6, { push: true }); press(p, NORTH, 400);
    expect(p.s.player.pos[2]).toBeGreaterThan(-5);
    expect(p.s.exited).toBeNull();
  });
  it('a doubled crate never sinks into the floor: beside every tray there is room, and on the plank the floor holds it', () => {
    const free = (p: Pilot): void => { const c = p.s.bodies.crate!, h = 0.8; for (const b of p.world.solids) expect([0, 1, 2].every(i => c.pos[i]! - h < b.max[i]! - 0.002 && c.pos[i]! + h > b.min[i]! + 0.002), `at ${c.pos.join(', ')}`).toBe(false); };
    const take = (): Pilot => at('r3-seesaw').walk(2.9, 5.6).walk(2.9, 1).face(Math.PI / 2).pick('crate');
    for (const z of [1, 2, 3, 4]) { const p = take().walk(2.75, z).face(Math.PI / 2).drop().wait(40).write('double', thing('crate')).wait(300); expect(p.s.mechs.beam!.active).toBe(z === 4); free(p); }
    for (const z of [3, 3.8, 4, 4.3]) { const p = take().walk(2.9, 5.6).walk(-1.3, 5.6).walk(-1.3, z).face(EAST).drop().wait(60); p.write('double', p.side('crate')).wait(300); expect(p.s.mechs.beam!.active).toBe(false); free(p); }
  });
  it('a doubled crate is too heavy to lift', () => { const p = at('r3-seesaw').walk(2.9, 5.6).walk(2.9, 1).face(Math.PI / 2); p.write('double', p.side('crate')); expect(() => p.pick('crate')).toThrow(); });
});

it('Small Change: you do not fit through the hole at your own size', () => {
  const p = at('r3-small-change').walk(-1.3, -2.6); press(p, NORTH, 200);
  expect(p.s.player.pos[2]).toBeGreaterThan(-4);
});

describe('The Uneven Door', () => {
  it('without ×2 you come up as high as you stood', () => {
    const p = at('r3-uneven-door').write('equals', paper('step'), paper('middle')).walk(-1.2, 4.6);
    let top = 0; p.face(NORTH);
    for (let i = 0; i < 300; i++) { p.tick({ move: [0, 1] }); if (p.had('passed')) top = Math.max(top, feet(p.s)); }
    expect(top).toBeLessThan(1);
  });
  it('up there you are too tall for the door', () => {
    const p = at('r3-uneven-door').write('equals', paper('step'), paper('middle')).write('double', paper('middle')).walk(-1.2, 4.6).go(0, s => s.player.scale === 2).go(0, s => s.player.grounded && s.player.pos[2] < -4.8);
    p.walk(0.1, -9, { push: true }); press(p, NORTH, 200);
    expect(p.s.exited).toBeNull(); expect(p.s.mechs.door!.active).toBe(true); expect(p.had('solved'), 'a giant is not done yet').toBe(false);
    p.walk(1.7, -6).move(p.sign('equals'), 0, paper('small')).walk(1.7, -4.5).move(p.sign('equals'), 1, paper('big')).move(p.sign('double'), 0, paper('big')).walk(-3.1, -7).walk(-3.1, -3).wait(30);
    expect(p.s.player.scale).toBe(1); expect(p.had('solved')).toBe(true);
  });
  it('the papers on the ledge are out of sight from below', () => {
    const p = at('r3-uneven-door');
    for (const scale of [1, 2] as const) for (let x = -4; x <= 4; x += 0.5) for (let z = -3.2; z <= 5.4; z += 0.4) for (const id of ['big', 'small']) for (const u of [-1, 0, 1]) for (const v of [-2, 0, 2]) {
      p.s.player.scale = scale; p.s.player.pos = [x, (z > 3.6 ? 0.8 : 0) + 0.85 * scale, z];
      expect(sees(p.world, p.s, paper(id, u / 2, v / 2)), `${id} from ${x}, ${z}, size ${scale}`).toBe(false);
    }
  });
});

it('The Ceiling Exam: you and the crate are 3, not 4', () => {
  const p = at('r3-ceiling-exam').walk(-1.6, 5.5).toward(-1.6, 4.4).pick('crate').write('equals', paper('west', 0, -2.5), paper('east', 0, -2.5)).write('minus', paper('west', 0, -1.5)).walk(-1, 7).walk(-5, 7).until(s => s.player.grounded);
  p.walk(0, 6).walk(0, -5.8).wait(30);
  expect(p.s.player.grav).toBe(-1);
  expect(p.s.mechs.button!.active).toBe(false);
});
