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
  forest: {
    tileset: 'forest',
    skyTop: 0x6b5ca5,
    skyBottom: 0xf6b48b,
    hillsFar: 0x4d6b57,
    hillsNear: 0x3b5a45,
    groundTop: 0x5f9e3a,
    groundTopLight: 0x8fd16a,
    groundFill: 0x8a5a33,
    groundFillDark: 0x5c3b22,
    rock: 0x7b7f86,
    backdrop: 'forest_bg',
    tiles: 'forest_tiles',
    propPrefix: 'forest_',
  },
};
