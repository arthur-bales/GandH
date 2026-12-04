import type { LevelTheme } from './types';

/** Provisional colour themes — one per future environment. */
export const THEMES: Record<string, LevelTheme> = {
  meadow: {
    tileset: 'meadow',
    skyTop: 0x7ec8f2,
    skyBottom: 0xd9f1ff,
    hillsFar: 0xa7d99b,
    hillsNear: 0x7cc46e,
    groundTop: 0x5cb85c,
    groundTopLight: 0x8ee07a,
    groundFill: 0xb07a4a,
    groundFillDark: 0x8c5a33,
    rock: 0x9a8f8a,
  },
};
