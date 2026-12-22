/** Song of each level (public/assets/music), looped while the level is played. A level not listed here has no music. */
export const LEVEL_MUSIC: Record<string, string> = {
  forest1: 'assets/music/level1.mp3', // Harley dans la forêt
  forest2: 'assets/music/level2.mp3', // Le Trafic maintenant
  road3: 'assets/music/level3.mp3', // On veut rentrer
  level4: 'assets/music/level4.mp3', // Le canapé est à moi
};

export const MUSIC_VOLUME = {
  /** Under the sound effects. */
  level: 0.4,
  /** Once the level is won or lost: leaves room for the jingle and the end screen. */
  ended: 0.18,
};
