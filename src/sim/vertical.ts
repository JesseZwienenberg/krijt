import { G, MAX_SPEED, PLAYER, type SimEvent, type V3, type WorldState } from '../contracts';
import { overlapsOn, type Box } from './geom';
import type { Space } from './doors';
import { bodyBox, bodyGrav, bodyMass, links, playerBox } from './laws';
import type { World } from './world';

/**
 * Vertical motion. Bodies that must move together form a group with one coordinate q; a member moves r·q
 * (r = −1 for the other pan of a pulley). A group accelerates with total force / total mass, so linked, strapped,
 * carried and stacked things all follow the same rule: forces add.
 */
interface Node { id: string; f: number; m: number; v: number; box: Box; g: number; r: number; pos: V3; vel: V3; cap: number }
interface Group { f: number; m: number; p: number; v: number; a: number; tied: boolean; held: boolean; stopped: boolean; cap: number; members: number[] }

const TOUCH = 1e-4;

export function vertical(w: World, s: WorldState, sp: Space, dt: number, ev: SimEvent[]): void {
  const p = s.player, nodes: Node[] = [], index = new Map<string, number>();
  const carried = p.holding;
  {
    const hm = carried ? bodyMass(w, s, carried) : 0, hg = carried ? bodyGrav(s, carried) : 1;
    const m = PLAYER.mass * p.scale ** 3;
    index.set('player', 0);
    nodes.push({ id: 'player', f: -G * (m * p.grav + hm * hg), m: m + hm, v: p.vel[1], box: playerBox(s), g: p.grav, r: 1, pos: p.pos, vel: p.vel, cap: MAX_SPEED });
  }
  for (const id of w.bodyIds) {
    const b = s.bodies[id]!;
    if (b.broken) continue;
    if (id === carried) { index.set(id, 0); continue; }
    const m = bodyMass(w, s, id), g = bodyGrav(s, id);
    index.set(id, nodes.length);
    nodes.push({ id, f: -G * m * g, m, v: b.vel[1], box: bodyBox(w, s, id), g, r: 1, pos: b.pos, vel: b.vel, cap: w.body[id]!.rail?.maxSpeed ?? MAX_SPEED });
  }

  const of = nodes.map((_, i) => i);
  const groups: Group[] = nodes.map((n, i) => ({ f: n.f, m: n.m, p: n.m * n.v, v: n.v, a: n.f / n.m, tied: false, held: false, stopped: false, cap: n.cap, members: [i] }));

  // Puts j's group into i's, so that node j moves k times as far as node i.
  const join = (i: number, j: number, k: 1 | -1, tied: boolean): void => {
    const A = groups[of[i]!]!, B = groups[of[j]!]!;
    if (A === B) { if (nodes[j]!.r !== nodes[i]!.r * k) A.held = true; if (tied) A.tied = true; return; }
    const flip = nodes[i]!.r * k * nodes[j]!.r;
    for (const n of B.members) { nodes[n]!.r *= flip; of[n] = of[i]!; A.members.push(n); }
    A.f += flip * B.f; A.p += flip * B.p; A.m += B.m; A.v = A.p / A.m; A.a = A.f / A.m;
    A.tied ||= B.tied || tied; A.held ||= B.held; A.cap = Math.min(A.cap, B.cap); B.members = [];
  };
  for (const [a, b] of links(s)) { const i = index.get(a), j = index.get(b); if (i !== undefined && j !== undefined) join(i, j, 1, true); }
  for (const d of w.level.bodies) if (d.strappedTo) { const i = index.get(d.strappedTo), j = index.get(d.id); if (i !== undefined && j !== undefined) join(i, j, 1, false); }
  for (const m of w.level.mechanisms) if (m.type === 'pulley') join(index.get(m.a)!, index.get(m.b)!, -1, true);

  // What touches what.
  const below = new Uint8Array(nodes.length), above = new Uint8Array(nodes.length), pairs: [number, number][] = [];
  const over = (a: Box, b: Box): boolean => overlapsOn(a, b, 0) && overlapsOn(a, b, 2);
  nodes.forEach((n, i) => {
    if (sp.move(n.id, n.box, 1, -2 * TOUCH) > -1.5 * TOUCH) below[i] = 1;
    if (sp.move(n.id, n.box, 1, 2 * TOUCH) < 1.5 * TOUCH) above[i] = 1;
    const rail = n.id === 'player' ? undefined : w.body[n.id]!.rail;
    if (rail) { if (n.pos[1] <= rail.min + TOUCH) below[i] = 1; if (n.pos[1] >= rail.max - TOUCH) above[i] = 1; }
    for (let j = 0; j < nodes.length; j++) if (j !== i && over(n.box, nodes[j]!.box) && Math.abs(n.box.max[1] - nodes[j]!.box.min[1]) < TOUCH) pairs.push([i, j]);
  });

  const settle = (c: Group): void => {
    c.stopped = c.held;
    let v = c.v, a = c.a;
    if (c.held) { v = 0; a = 0; }
    const stuck = (up: boolean): boolean => c.members.some(i => (up === (nodes[i]!.r > 0) ? above[i] : below[i]));
    if (v > 0 && stuck(true)) v = 0; else if (v < 0 && stuck(false)) v = 0;
    if (Math.abs(v) < 1e-9 && ((a > 0 && stuck(true)) || (a < 0 && stuck(false)))) { a = 0; c.stopped = true; }
    c.v = v; c.a = a; c.p = v * c.m;
  };
  for (const c of groups) if (c.members.length) settle(c);
  for (let guard = 0, again = true; again && guard < 64; guard++) {
    again = false;
    for (const [lo, hi] of pairs) {
      const A = groups[of[lo]!]!, B = groups[of[hi]!]!;
      if (A === B) continue;
      const dv = A.v * nodes[lo]!.r - B.v * nodes[hi]!.r, da = A.a * nodes[lo]!.r - B.a * nodes[hi]!.r;
      if (dv > 1e-9 || (dv > -1e-9 && da > 1e-9)) {
        join(lo, hi, 1, false);
        const c = groups[of[lo]!]!;
        c.a = c.f / c.m;
        settle(c);
        again = true;
      }
    }
  }

  // Move group by group; the lowest risk of overlap is to let everything stop at first contact.
  for (const c of groups) {
    if (!c.members.length) continue;
    let v = c.v + (c.stopped ? 0 : c.a * dt);
    // A balanced group comes gently to rest instead of drifting forever.
    if (Math.abs(c.f) < 1e-6 && (c.tied || c.members.length > 1 || (c.members[0] === 0 && carried))) v = Math.abs(v) < 0.02 ? 0 : v * (1 - 1.6 * dt);
    v = Math.max(-c.cap, Math.min(c.cap, v));
    let q = v * dt, hit = false;
    for (const i of c.members) {
      const n = nodes[i]!, d = q * n.r;
      const others: { id: string; box: Box }[] = [];
      nodes.forEach((o, j) => { if (of[j] !== of[i]) others.push(o); });
      let got = sp.move(n.id, n.box, 1, d);
      if (got !== d) hit = true;
      const got2 = sp.move(n.id, n.box, 1, got, others);
      got = got2;
      const rail = n.id === 'player' ? undefined : w.body[n.id]!.rail;
      if (rail) { const y = n.pos[1] + got; if (y < rail.min && got < 0) { got = rail.min - n.pos[1]; hit = true; } else if (y > rail.max && got > 0) { got = rail.max - n.pos[1]; hit = true; } }
      if (got !== d) q = got * n.r;
    }
    if (hit && c.members.some(i => sp.smash(nodes[i]!.box, 1, v * nodes[i]!.r, ev))) hit = false;
    if (hit && Math.abs(v) > 0.6) {
      for (const i of c.members) {
        const n = nodes[i]!, d = v * n.r;
        const lead: V3 = [n.pos[0], d < 0 ? n.box.min[1] : n.box.max[1], n.pos[2]];
        if (c.members.length === 1 || sp.move(n.id, n.box, 1, v * dt * n.r) !== v * dt * n.r) ev.push({ t: 'landed', who: n.id, speed: Math.abs(v), at: lead });
      }
    }
    if (hit) v = 0;
    for (const i of c.members) {
      const n = nodes[i]!, d = q * n.r;
      n.pos[1] += d; n.box.min[1] += d; n.box.max[1] += d; n.vel[1] = v * n.r;
    }
  }

  // Standing: touching something on the side gravity (or the net pull) pushes you to.
  const me = nodes[0]!;
  p.grounded = [...sp.walls('player', me.box, 0.01), ...nodes.slice(1).map(n => n.box)].some(b => over(me.box, b) && Math.abs(p.grav > 0 ? me.box.min[1] - b.max[1] : me.box.max[1] - b.min[1]) < TOUCH);
  if (carried) s.bodies[carried]!.vel = [...p.vel];
}
