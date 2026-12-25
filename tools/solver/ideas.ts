import type { SignKind, Target } from '../../src/contracts';
import type { Limits } from './search';

interface Idea { idea: string; /** What must be impossible without the key idea. */ needs?: { name: string; limits: Limits }[]; objects?: string[]; /** What we decided about an unintended way out. */ kept?: string }

/** Refuses these signs on these targets. */
const no = (kind: SignKind | null, where: (t: Target) => boolean): Limits => ({ forbid: (k, t) => (!kind || k === kind) && where(t) });
const thing = (id: string) => (t: Target): boolean => t.on === 'body' && t.id === id;
const paper = (id?: string) => (t: Target): boolean => t.on === 'surface' && (!id || t.id === id);

/** Per level: the idea, and what must be impossible without it. The search itself never reads this. */
export const IDEAS: Record<string, Idea> = {
  'r1-wardrobe': { idea: '− lifts what you cannot push, and what falls up can press a button on the ceiling.', needs: [{ name: 'without a sign on the wardrobe', limits: no(null, thing('wardrobe')) }] },
  'r1-joint-effort': { idea: 'Forces add: 1.5 up does not lift 2 down, but 1.5 + 1 does.', needs: [{ name: 'without a − on the crate', limits: no('minus', thing('crate')) }, { name: 'without a − on the table', limits: no('minus', thing('table')) }] },
  'r1-umbrella': { idea: 'What you carry counts too: 2 down and 1 up on a mass of 3 is a third of gravity.', needs: [{ name: 'without a − on the crate', limits: no('minus', thing('crate')) }], objects: ['crate'] },
  'r1-equilibrium': { idea: 'Balance means "no reason to change", not "at the bottom".', needs: [{ name: 'without a − on the trunk', limits: no('minus', thing('trunk')) }], kept: 'After the − on your own trunk, a − on the other pan also brings you back. That is the same thought about balance.' },
  'r2-here-is-there': { idea: 'A wall and a ceiling are both just surfaces.', needs: [{ name: 'without a doorway', limits: no('equals', paper()) }], objects: ['crate'] },
  'r2-endless-fall': { idea: 'Speed survives a doorway, so falling can be saved up and aimed.', needs: [{ name: 'without a doorway in the ceiling', limits: no('equals', paper('ceiling')) }], kept: 'The crate is not needed: you can fall through the floor yourself, move the sign, and break the planks in person. That is the same idea, and a better story, so it stays.' },
  'r2-twins': { idea: 'An equation fixes the change, not the starting point.', needs: [{ name: 'without an = on the twin', limits: no('equals', thing('twin')) }], objects: ['mine'] },
  'r2-ballast': { idea: 'With everything in balance, what you hold decides where you go.', kept: 'A − on the platform instead of on the crate also takes you up, but then you ride past the door and have to step off on the way. It still turns on the balance of weights, so it stays.', needs: [{ name: 'without an =', limits: no('equals', () => true) }], objects: ['crate'] },
  'r3-seesaw': { idea: 'Twice the size is eight times the mass, and distance multiplies again.', needs: [{ name: 'without a ×2 on the crate', limits: no('double', thing('crate')) }], objects: ['crate'] },
  'r3-small-change': { idea: 'A doorway with ×2 halves what goes through it backwards, and one eighth times eight is one.', needs: [{ name: 'without a doorway', limits: no('equals', paper()) }, { name: 'without a ×2 on the crate', limits: no('double', thing('crate')) }], objects: ['crate'] },
  'r3-uneven-door': { idea: 'A doorway with ×2 doubles speed as well as size, and going back undoes it.', needs: [{ name: 'without a ×2 on a doorway', limits: no('double', paper()) }, { name: 'without moving to the papers on the ledge', limits: no('equals', t => t.id === 'small' || t.id === 'big') }] },
  'r3-ceiling-exam': { idea: 'A sign on a doorway holds for everything that goes through, so − turns you over.', needs: [{ name: 'without a − on a doorway', limits: no('minus', paper()) }, { name: 'without a ×2 on the crate', limits: no('double', thing('crate')) }], objects: ['crate'] },
  finale: { idea: 'He wrote the assumption, so he holds up everything. Move the furniture first, and take back the = last.', needs: [{ name: 'without walking on the ceiling', limits: no('minus', paper()) }], kept: 'Taking back the − of the bookcase first, and then falling on top of it, also works. It needs the same insight about what he wrote, so it stays.' },
};
