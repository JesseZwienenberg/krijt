import type { LevelData } from '../contracts';
import { wardrobe } from './r1-wardrobe';

/** In playing order. */
export const LEVELS: LevelData[] = [wardrobe];
export const levelById = (id: string): LevelData | undefined => LEVELS.find(l => l.id === id);
