/** Mr. Kwast, in chalk. Dry, never cruel, never wacky. */
export const LINES = {
  elegant: ['Elegant.'],
  sloppy: ['Sloppy. But correct.'],
  cat: ['The cat is not part of the exercise.', 'Lemma does not take chalk.', 'She has been proven already.'],
  mixed: ['Apples and walls.'],
  sameTarget: ['Everything equals itself. Next.'],
  sameSign: ['It says that already.'],
  noRoom: ['There is no room for that much.'],
  notYours: ['That one is mine.'],
  pairLimit: ['Two doorways are plenty.'],
  noPaper: ['Chalk wants paper. Look for the double frame.'],
  heavy: ['Eight is more than two. We covered this.', 'Push harder. It has never helped, but push harder.'],
  waiting: ['Equal to what?'],
  still: ['Take your time. I did.'],
  rewound: ['Second thoughts are the good ones.'],
} as const;
export type LineKey = keyof typeof LINES;
