import { paper, thing, type Pilot } from './pilot';

/** Reference solutions, one or more per level. The first is the intended one, at the record. */
export interface Solution { level: string; name: string; play: (p: Pilot) => void; chalk?: number }

const y = (id: string, over: number) => (s: Pilot['s']): boolean => s.bodies[id]!.pos[1] >= over;
export const SOLUTIONS: Solution[] = [
  { level: 'r1-wardrobe', name: 'one stroke', play: p => { p.wait(10).write('minus', thing('wardrobe', '+z', 0, 0.2)).wait(110).leave(0, -6.6); } },
  {
    level: 'r1-joint-effort', name: 'both pull', play: p => {
      p.walk(0, 0.9).write('minus', thing('crate')).walk(0, -1.8).write('minus', thing('table', '+y')).until(s => s.player.pos[1] > 3.95).walk(0, -4).leave(0, -9);
    },
  },
  {
    level: 'r1-umbrella', name: 'drift', play: p => {
      p.walk(-1.1, 1.8).toward(-1.1, 0.5).pick('crate').write('minus', thing('crate')).walk(0, 1.8).go(0, s => s.mechs.over!.active).leave(0, -11);
    },
  },
  {
    level: 'r1-equilibrium', name: 'stop at the door', chalk: 0, play: p => {
      p.write('minus', thing('trunk')).until(y('mine', 3.6 - 0.08 - 0.72)).erase(p.sign('minus')).wait(200).leave(0, -3.8);
    },
  },
  {
    level: 'r2-here-is-there', name: 'out of the ceiling', play: p => {
      p.walk(-1.4, 1.7).toward(-1.5, 0.6).pick('crate').write('equals', paper('wall'), paper('ceiling')).walk(4, 1.2).until(s => s.player.grounded).walk(-0.8, -4.6).face(Math.PI / 2).drop().wait(40).leave(1.3, -9.4);
    },
  },
  {
    level: 'r2-endless-fall', name: 'save it up, then aim', play: p => {
      p.walk(-2.9, -0.5).toward(-2.9, -1.7).pick('crate').write('equals', paper('floor'), paper('ceiling')).walk(-2.15, 0).face(-Math.PI / 2).drop();
      p.until(s => s.bodies.crate!.vel[1] < -19).move(p.sign('equals'), 1, paper('wall', 0, -0.5)).until(s => s.mechs.planks!.active).erase(p.sign('equals'));
      p.walk(0.6, -2.6).walk(0.9, -4.4).walk(2.4, -4.9).leave(2.4, -8.2);
    }, chalk: 0,
  },
  {
    // Found by the solver, and kept: the player is something that can be thrown, too.
    level: 'r2-endless-fall', name: 'in person', play: p => {
      p.write('equals', paper('floor'), paper('ceiling')).walk(-2.6, 0).go(-Math.PI / 2, s => s.player.pos[0] > -1.4).until(s => s.player.vel[1] < -19).move(p.sign('equals'), 1, paper('wall', 0, -0.5));
      p.until(s => s.mechs.planks!.active).until(s => s.player.grounded).wait(30).walk(2.4, -4.9).leave(2.4, -8.2);
    },
  },
  {
    level: 'r2-twins', name: 'erase, step back, again', play: p => {
      p.walk(-0.3, 1.38).write('equals', thing('mine'), thing('twin', '-x')).walk(-0.3, -3, { push: true }).erase(p.sign('equals')).pick('mine').walk(-1.2, 0.3).walk(-1.2, 1.3);
      p.face(0).drop().wait(5);
      p.walk(-1.2, 1.38, { push: true });
      p.write('equals', thing('mine'), thing('twin', '-x')).walk(-1.2, -3, { push: true }).until(s => s.mechs.button!.active).walk(-2.4, 0.4).leave(-2.4, -3.8);
    },
  },
  {
    level: 'r2-ballast', name: 'you are the control system', play: p => {
      p.walk(0, -0.75).write('equals', thing('platform', '+y', 0, 0.55)).walk(0.8, 1.2).write('equals', thing('trunk')).write('minus', thing('trunk')).until(y('platform', -0.09));
      p.walk(0, 1.4).walk(-1.6, 1.4).toward(-1.7, 0.4).pick('crate').walk(0, 0.2).walk(0, -1.4).face(0).until(s => s.mechs.key!.active).wait(20);
      p.write('minus', thing('crate')).until(y('platform', -3.2 - 0.08 - 0.85)).drop().wait(150).leave(0, -5.2);
    },
  },
  {
    // Found by the solver, and kept: turn the platform around and step off on the way past.
    level: 'r2-ballast', name: 'turn the lift around', play: p => {
      p.walk(0, -0.75).write('equals', thing('platform', '+y', 0, 0.55)).walk(0.8, 1.2).write('equals', thing('trunk')).write('minus', thing('trunk')).until(y('platform', -0.09));
      p.walk(0, 1.4).walk(-1.6, 1.4).toward(-1.7, 0.4).pick('crate').walk(0, 0.2).walk(0, -1.4).face(0).until(s => s.mechs.key!.active).wait(20);
      p.write('minus', thing('platform', '+y', 0, -0.4)).until(y('platform', -4)).leave(0, -5.2);
    },
  },
  {
    level: 'r3-seesaw', name: 'eight at four', play: p => {
      p.walk(2.9, 5.6).walk(2.9, 1).face(Math.PI / 2).pick('crate').walk(2.75, 4).face(Math.PI / 2).drop().wait(30).write('double', thing('crate')).until(s => s.mechs.beam!.active).wait(5);
      p.walk(2.75, 5.8).walk(0, 5.8).leave(0, -10.6);
    },
  },
  {
    level: 'r3-small-change', name: 'one ×2, used twice', play: p => {
      p.walk(0.9, -0.5).toward(0.9, -1.6).pick('crate').write('equals', paper('left'), paper('right')).write('double', paper('left')).walk(-5, 0.4).wait(20);
      p.walk(-1.3, -2.6).walk(-1.3, -5.2).face(0).drop().wait(20);
      // From here both the paper and the crate behind the hole are in sight.
      p.walk(-1.3, -2.6).move(p.sign('double'), 0, thing('crate')).until(s => s.mechs.button!.active).walk(1.9, -3).leave(1.9, -6.2);
    },
  },
  {
    level: 'r3-uneven-door', name: 'the law, twice', play: p => {
      p.write('equals', paper('step'), paper('middle')).write('double', paper('middle')).walk(-1.2, 4.6).go(0, s => s.player.scale === 2).go(0, s => s.player.grounded && s.player.pos[2] < -4.8);
      // The ×2 lies down there: it can only be taken along from the edge.
      p.walk(1.7, -4.5);
      p.move(p.sign('equals'), 0, paper('small')).move(p.sign('equals'), 1, paper('big')).move(p.sign('double'), 0, paper('big'));
      p.walk(-3.1, -7).walk(-3.1, -3).wait(30).walk(1.7, -7).leave(1.7, -12.6);
    },
  },
  {
    level: 'r3-ceiling-exam', name: 'the rule holds here too', play: p => {
      p.walk(-1.6, 5.5).toward(-1.6, 4.4).pick('crate').write('equals', paper('west', 0, -2.5), paper('east', 0, -2.5)).write('minus', paper('west', 0, -1.5)).walk(-1, 7).walk(-5, 7).until(s => s.player.grounded);
      p.walk(0, 6).walk(0, -4.9).drop().wait(20).write('double', p.side('crate')).until(s => s.mechs.button!.active).walk(-1.8, -4.9).walk(-1.8, -9).walk(0, -10.5).walk(0, -13.6);
      p.move(p.sign('equals'), 0, paper('back-west', 0, 2.8)).move(p.sign('equals'), 1, paper('back-east', 0, 2.8)).move(p.sign('minus'), 0, paper('back-west', 0, 1.6));
      p.walk(-2.6, -14).walk(-2.6, -10).until(s => s.player.grounded).walk(0, -15).leave(0, -21.2);
    },
  },
  {
    level: 'finale', name: 'the stairs you planned', play: p => {
      p.write('equals', paper('tall-east', 0, -2.5), paper('tall-south', 0, -2.5)).write('minus', paper('tall-south', 0, -1.4)).walk(3, 4.6).walk(3, 8).until(s => s.player.grounded);
      // Each piece goes against the beam, and then towards the door until it touches what is already there.
      for (const [id, z] of [['bookcase', -4.4], ['cabinet', -2.4], ['bench', -0.4]] as const) {
        p.walk(1.8, 3).walk(-4.9, 2.6).walk(-4.9, z).walk(0, z, { push: true });
        p.walk(-1.2, z).walk(-1.2, z + 1.3).walk(0, z + 1.3).walk(0, -9.4, { push: true });
        if (Math.abs(p.s.bodies[id]!.pos[0]) > 0.1) p.fail(`${id} is not in line`);
        p.walk(0, 2.6);
      }
      p.erase(1).until(s => s.player.grounded && s.player.grav === 1).wait(120).walk(0, 2).walk(0, -6).leave(0, -13);
    },
  },
  {
    // Unintended, and kept: take back the − of one piece first, then let yourself fall on top of it.
    level: 'finale', name: 'only the bookcase', play: p => {
      p.write('equals', paper('tall-east', 0, -2.5), paper('tall-south', 0, -2.5)).write('minus', paper('tall-south', 0, -1.4)).walk(3, 4.6).walk(3, 8).until(s => s.player.grounded);
      p.walk(1.8, 3).walk(-4.9, 2.6).walk(-4.9, -4.4).walk(0, -4.4, { push: true }).walk(-1.2, -4.4).walk(-1.2, -3.1).walk(0, -3.1).walk(0, -9.4, { push: true });
      p.erase(p.s.signs.find(g => g.a.id === 'bookcase')!.id).wait(90).walk(0, -9.55).erase(1).wait(120).leave(0, -13);
    },
  },
];
