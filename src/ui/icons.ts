import type { SignKind } from '../contracts';

/** Icons drawn with the same pen as the world. */
const ring = '<path class="disc" d="M31 4C48 3 57 15 56 31C55 47 45 57 29 56C13 55 3 45 4 29C5 14 15 5 33 4"/><path class="again" d="M27 5C44 2 58 14 57 32C56 46 46 58 30 57C14 57 2 44 4 28"/>';
export const round = (inner: string): string => `<svg viewBox="0 0 60 60" aria-hidden="true">${ring}${inner}</svg>`;
export const ICON = {
  hint: '<path d="M22 24C21 15 38 13 39 23C39 30 30 30 30 37"/><path d="M29.6 43.4L30.6 44.6"/>',
  menu: '<path d="M18 21L42 20M18 30L43 31M17 40L41 39"/>',
  rewind: '<path d="M30 19L16 30L30 42ZM44 18L31 30L44 41Z"/>',
  freeze: '<path d="M23 19L22 41M37 18L38 41" stroke-width="5"/>',
  go: '<path d="M23 17L43 30L22 43Z" stroke-width="3.6"/>',
  back: '<path d="M20 20L41 41M41 19L19 41"/>',
  /** A hand under a box. An arrow up was read as climbing. */
  pick: '<path d="M22 13L39 12L40 29L23 30Z"/><path d="M12 45L20 37C24 34 28 35 31 37L41 36C47 35 48 41 42 42L31 44L22 49"/>',
  /** A box going down to the floor. */
  drop: '<path d="M22 28L38 27L39 43L23 44Z"/><path d="M12 47L49 46M30 10L30 21M25 17L30 22L35 16"/>',
  use: '<path d="M21 31L28 39L41 21"/>',
};
export const SIGN_ICON: Record<SignKind, string> = {
  minus: '<path d="M16 31L45 29" stroke-width="4.5"/>',
  equals: '<path d="M16 24L44 23M17 37L45 36" stroke-width="4.5"/>',
  double: '<path d="M12 22L26 40M26 21L12 40" stroke-width="4"/><path d="M32 25C34 17 46 17 46 26C46 32 37 36 32 41L48 40" stroke-width="4"/>',
};
/** A stick of chalk. It is the player's, so it is the one thing in the interface that is red. */
export const stick = (left: boolean): string =>
  left ? '<svg viewBox="0 0 20 56" aria-hidden="true"><path d="M4 7C4 2 16 2 16 7L17 49C16 54 4 54 4 49Z" fill="#d8321f"/><path d="M5 8C8 11 13 11 16 8M12 18L12 42" stroke-width="1.2"/></svg>'
    : '<svg viewBox="0 0 20 56" aria-hidden="true"><path d="M4 7C4 2 16 2 16 7L17 49C16 54 4 54 4 49Z" stroke-dasharray="4 5" stroke-width="1.4" opacity=".6"/></svg>';
/** An = that has only one side yet, and the way to take it back. */
export const HALF = '<svg viewBox="0 0 150 60" aria-hidden="true"><path class="disc" d="M12 7C50 2 104 4 137 7C146 20 145 42 138 53C100 57 44 58 13 53C4 40 5 19 14 6"/><path d="M22 25L48 24M23 37L49 36" stroke-width="4.5"/><path d="M66 22C68 14 82 14 82 23C82 30 74 30 74 37M74 45L74.5 45.5" stroke-width="3.4" stroke-dasharray="none"/><path d="M106 21L126 41M126 20L105 41"/></svg>';
export const TICK_MARK = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M7 22L16 32L34 8" stroke-width="4"/></svg>';
export const EMPTY_MARK = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 6C30 6 35 13 34 21C33 30 27 35 19 34C10 33 6 27 6 19C7 11 12 6 22 6" stroke-width="2.4"/></svg>';
/** The clock that turns back while you rewind, with room for the seconds. */
export const CLOCK = '<svg viewBox="-34 -34 68 68"><path class="disc" d="M0 -30C18 -31 31 -17 30 1C30 18 17 31 -1 30C-18 30 -31 17 -30 -1C-30 -18 -17 -30 2 -30"/><path d="M0 -25V-21M25 0H21M0 25V21M-25 0H-21"/><g class="hand"><path d="M0 5V-17M-5 -12L0 -18L5 -12"/></g></svg><span></span>';
const base = '<path class="base" d="M0 -57C34 -58 57 -33 56 1C55 33 32 57 -2 56C-34 55 -57 32 -56 -2C-55 -34 -31 -57 4 -57"/>', disc = '<path class="disc" d="M1 -25C16 -25 26 -13 25 1C24 16 13 26 -1 25C-16 24 -26 13 -25 -1C-24 -16 -13 -26 3 -25"/>';
/** The two sticks: arrows all round to walk, and an eye to look around. */
export const STICK = {
  walk: `<svg viewBox="-62 -62 124 124" aria-hidden="true">${base}<path class="ways" d="M-7 -41L0 -48L7 -41M-7 41L0 48L7 41M-41 -7L-48 0L-41 7M41 -7L48 0L41 7"/><g class="knob">${disc}<path d="M0 12V-12M-8 -4L0 -13L8 -4"/></g></svg>`,
  look: `<svg viewBox="-62 -62 124 124" aria-hidden="true">${base}<path class="ways" d="M-39 -9C-47 -4 -47 4 -39 9M-46 5L-39 9L-41 1M39 -9C47 -4 47 4 39 9M46 5L39 9L41 1"/><g class="knob">${disc}<path d="M-15 1C-8 -10 8 -10 15 0C8 10 -8 10 -15 1"/><circle r="3.4"/></g></svg>`,
};
