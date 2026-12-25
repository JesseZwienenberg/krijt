import { Drawing, KIND } from './draw';
import { BOOKS } from './palette';

/** What a level may pass to a prop. */
export type Opt = Record<string, unknown>;
export type Draw = (d: Drawing, o: Opt) => void;
export const num = (o: Opt, k: string, d: number): number => (typeof o[k] === 'number' ? (o[k] as number) : d);

/** A row of books, some of them leaning. */
export function books(d: Drawing, x0: number, x1: number, y: number, z: number, h: number): void {
  let x = x0;
  while (x < x1) { const w = d.rnd(0.035, 0.085), t = h * d.rnd(0.72, 1); d.box(w, t, 0.2, x + w / 2, y + t / 2, z, BOOKS[Math.floor(d.rnd(BOOKS.length))]!, KIND.plain, 0, 0, d.rnd() > 0.88 ? -0.12 : 0); x += w + 0.006; }
}
