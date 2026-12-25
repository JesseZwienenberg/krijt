import type { LevelData } from '../contracts';
import { wardrobe } from './r1-wardrobe';
import { jointEffort } from './r1-joint-effort';
import { umbrella } from './r1-umbrella';
import { equilibrium } from './r1-equilibrium';
import { hereIsThere } from './r2-here-is-there';
import { endlessFall } from './r2-endless-fall';
import { twins } from './r2-twins';
import { ballast } from './r2-ballast';
import { seesaw } from './r3-seesaw';
import { smallChange } from './r3-small-change';
import { unevenDoor } from './r3-uneven-door';
import { ceilingExam } from './r3-ceiling-exam';
import { finale, hall } from './hall';
import { corridor } from './corridor';

/** The puzzles, in playing order. */
export const LEVELS: LevelData[] = [wardrobe, jointEffort, umbrella, equilibrium, hereIsThere, endlessFall, twins, ballast, seesaw, smallChange, unevenDoor, ceilingExam];
/** The places in between, and the end. */
export const PLACES: LevelData[] = [hall, corridor, finale];
export const levelById = (id: string): LevelData | undefined => LEVELS.find(l => l.id === id) ?? PLACES.find(l => l.id === id);

/** Where a new game begins, once the hall and the corridor are connected. */
export const START = 'hall';
export const LAST_OF_ROOM = { 1: 'r1-equilibrium', 2: 'r2-ballast', 3: 'r3-ceiling-exam' } as const;
/** The rooms that are finished, which is also the number of lines of the proof on the board. */
export const roomsDone = (solved: (id: string) => boolean): number => ([1, 2, 3] as const).filter(r => solved(LAST_OF_ROOM[r])).length;
/** Where an exit really leads. The hall is the finale once all three rooms are done. 'credits' is not a level. */
export const route = (to: string, solved: (id: string) => boolean): string => (to === 'hall' && roomsDone(solved) === 3 ? 'finale' : to);
export { finale };
