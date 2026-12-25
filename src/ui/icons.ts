import type { SignKind } from '../contracts';

/** Icons drawn with the same pen as the world. */
const ring = '<path class="disc" d="M31 4C48 3 57 15 56 31C55 47 45 57 29 56C13 55 3 45 4 29C5 14 15 5 33 4"/><path class="again" d="M27 5C44 2 58 14 57 32C56 46 46 58 30 57C14 57 2 44 4 28"/>';
export const round = (inner: string): string => `<svg viewBox="0 0 60 60" aria-hidden="true">${ring}${inner}</svg>`;
export const ICON = {
  menu: '<path d="M18 21L42 20M18 30L43 31M17 40L41 39"/>',
  rewind: '<path d="M30 19L16 30L30 42ZM44 18L31 30L44 41Z"/>',
  freeze: '<path d="M23 19L22 41M37 18L38 41" stroke-width="5"/>',
  go: '<path d="M23 17L43 30L22 43Z" stroke-width="3.6"/>',
  back: '<path d="M20 20L41 41M41 19L19 41"/>',
  pick: '<path d="M17 43L43 43M30 38L30 17M21 26L30 16L39 25"/>',
  drop: '<path d="M17 44L43 44M30 16L30 37M21 28L30 38L39 28"/>',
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
