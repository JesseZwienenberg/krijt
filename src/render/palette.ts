/** Every colour in the world. Red belongs to the player: tests/render/palette.test.ts keeps it out of WORLD. */
export const CHALK_RED = '#d8321f';
export const CHALK_WHITE = '#fbf8ee';
export const INK = '#1b1823';
export const PAPER = '#f8f2e3';

export const WORLD = {
  wood: '#c98a4e', wood2: '#a9743f', dark: '#6b4c35', iron: '#47556b', brass: '#d9b14e', cream: '#f3e7cf', paper: '#fbf4e2',
  wall: '#ecd9b6', plaster: '#eadfc8', ceiling: '#e8dcc6', floor: '#c08048', stone: '#c9c2b2', tile: '#4c9a8e', radiator: '#d9d2c4',
  curtain: '#ecd48c', board: '#23453f', leaf: '#5f9e5e', sea: '#5fa9c4', land: '#8dbb62', sand: '#e2c46c',
  ochre: '#d99b35', blue: '#3c6f8e', green: '#59814b', plum: '#6f5a86', oat: '#e6d7b4', slate: '#2e4a57', copper: '#b9824f', leather: '#96683f',
  /** The band around everything that takes chalk. Nothing else has it. */
  tape: '#f6b51e',
  lamp: '#fff1c9', cat: '#26202f',
} as const;
/** The tiles below and the plaster above, for the hall and corridor and for each of the three rooms: arithmetic, library and lab, gym and workshop. */
export const ROOMS = [['#40876e', '#5ca897', '#ffffff'], ['#408780', '#5ca897', '#ffffff'], ['#46698c', '#6a93b3', '#eef4f8'], ['#6f8552', '#94a86c', '#fff3da']] as const;
export type Paint = keyof typeof WORLD;
export const BOOKS: Paint[] = ['blue', 'ochre', 'green', 'plum', 'oat', 'slate', 'copper'];
