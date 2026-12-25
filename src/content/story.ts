/** What the school tells without anyone explaining it. */

/** The large board in the hall. The first line was there; the others are written by an invisible hand, one per finished room. */
export const PROOF = {
  title: 'Suppose: inside = outside.',
  lines: ['Let up = −down.', 'If here = there, then leaving is arriving.', 'But half of a way in is still a way out.'],
} as const;

/** The end, in the order in which it is written. `after` is the silence before a line, in seconds. */
export const ENDING = [
  { text: 'Contradiction. ∎', after: 2.5 },
  { text: 'Sloppy. But correct.', after: 4 },
] as const;

/** Under the player's own handwriting. */
export const CREDITS = ['Krijt', 'All handwriting: you.', 'All mistakes: also you. Thank you for those.', 'With Lemma, as herself.', 'Mr. Kwast has gone outside.'] as const;

/**
 * Six drawings in the margins of the world: the last day of Mr. Kwast, in this order. `draw` is what to draw, in a few
 * thin pen lines, about 0.3 m wide. `text` is what stands under it, in his small handwriting.
 */
export const NOTES = {
  bell: { draw: 'a school bell on a rope, not ringing, and an empty coat rack', text: '16:00. Everyone has gone home.' },
  tea: { draw: 'a cup of tea next to a page full of crossed-out lines, with a paw print on it', text: '19:30. Lemma disagrees with line four.' },
  shelf: { draw: 'a ladder against a bookcase that hangs from the ceiling', text: '22:10. Moved the furniture. It was in the way of an idea.' },
  door: { draw: 'a front door with = on it, and the same door again, smaller, seen through the opening', text: '01:15. Wrote it down. It is only an assumption.' },
  round: { draw: 'a man with his bag walks out of a door on the left and in at a door on the right', text: '01:16. Went home. Arrived at school.' },
  key: { draw: 'a small figure outside in the grass, seen through a keyhole, with a cat', text: 'Somebody will have to leave. It cannot be me: I assumed it.' },
} as const;
export type NoteKey = keyof typeof NOTES;
