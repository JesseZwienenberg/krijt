import '@fontsource/caveat/700.css';
import { lookQuat } from '../../src/app/eye';
import type { SignKind, V3, WorldState } from '../../src/contracts';
import { LEVELS, PLACES } from '../../src/content';
import { View } from '../../src/render/view';
import { clone, compile, IDLE, start, step, type World } from '../../src/sim';
import { ROOMS } from './rooms';

/**
 * Shows any room from any spot, without the game around it. From a script:
 * gallery.open('doors'); gallery.write('equals', 'back'); gallery.shot([0, 1.6, 4], 0, 0)
 */
const view = new View(document.querySelector('canvas')!), q = new URLSearchParams(location.search);
let world: World, s: WorldState, before: WorldState, painted = false;
export const gallery = {
  view, get state() { return s; },
  open(id: string, paint = true): void { world = compile([...ROOMS, ...LEVELS, ...PLACES].find(l => l.id === id)!); s = start(world); before = clone(s); painted = paint; view.load(world); view.page = 0; view.boil = false; for (let i = 0; i < 40; i++) view.sync(s, s, 1, 0.05, 1, painted); },
  /** On a surface, or on a face of a body when `face` is given. */
  write(kind: SignKind, id: string, u = 0, v = 0, face?: '+x' | '-x' | '+z' | '-z'): string[] { return this.run(0, { kind, id, u, v, face }); },
  run(ticks: number, w?: { kind: SignKind; id: string; u: number; v: number; face?: '+x' | '-x' | '+z' | '-z' }): string[] {
    const out: string[] = [];
    if (w) { const f = s.frozen; s.frozen = true; out.push(...step(world, s, { ...IDLE, commands: [{ t: 'write', kind: w.kind, ink: 0, target: w.face ? { on: 'body', id: w.id, face: w.face, u: w.u, v: w.v } : { on: 'surface', id: w.id, u: w.u, v: w.v } }] }).map(e => JSON.stringify(e))); s.frozen = f; }
    for (let i = 0; i < ticks; i++) { before = clone(s); out.push(...step(world, s, IDLE).map(e => JSON.stringify(e))); view.sync(before, s, 1, 1 / 60, 1, painted); }
    for (let i = 0; i < 12 && !ticks; i++) view.sync(s, s, 1, 0.05, 1, painted);
    return out;
  },
  /** `body` is the middle of the player, for eyes that are already through a doorway. */
  shot(pos: V3, yaw = 0, pitch = 0, grav = 1, fov = 62, body?: V3): typeof view.stats { s.player.pos = body ?? [pos[0], pos[1] - 0.72 * grav, pos[2]]; view.sync(s, s, 1, 0, 1, painted); view.render({ pos, quat: lookQuat(yaw, pitch, grav), fov }); return view.stats; },
};
declare global { interface Window { gallery: typeof gallery } }
await document.fonts.load('700 40px Caveat');
view.resize(innerWidth, innerHeight, +(q.get('r') ?? 1)); gallery.open(q.get('room') ?? ROOMS[0]!.id);
window.gallery = gallery;
