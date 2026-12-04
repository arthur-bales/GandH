/** Global, level-independent settings. */
/** Pixel / retro font used by every text of the game (loaded in main.ts before the game starts). */
export const FONT = '"Pixelify Sans", monospace';
/** Fixed logical height; the width adapts to the screen ratio (no black bars). */
export const GAME_HEIGHT = 720;
export const GAME_WIDTH_DEFAULT = 1280;
export const GAME_WIDTH_MIN = 1000; // ~ 4:3 tablets
export const GAME_WIDTH_MAX = 1800; // ~ 21:9

export const DEBUG = {
  /** Draw Arcade bodies (toggle in game with F1). */
  physics: false,
  /** Log animation changes in the console. */
  animations: false,
};

export const CAMERA = {
  /** >1 = closer to the player (the visible world area shrinks by this factor). */
  zoom: 1.3,
  lerpX: 0.12,
  lerpY: 0.12,
  /** Horizontal look-ahead in the facing direction (px). */
  lookAhead: 90,
  deadzoneWidth: 80,
  deadzoneHeight: 120,
};

export const DEPTH = {
  background: -100,
  parallax: -50,
  platforms: 0,
  objects: 10,
  collectibles: 15,
  inactiveCharacter: 20,
  activeCharacter: 25,
  foreground: 40,
  effects: 50,
  prompts: 60,
} as const;
