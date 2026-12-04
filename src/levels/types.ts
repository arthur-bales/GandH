/**
 * Level data format. Coordinates follow Tiled conventions (rectangles are
 * top-left x/y + width/height; point objects are x/y), so levels authored in
 * Tiled can be converted 1:1 from an object layer (type = Tiled "class").
 */
export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}
export interface Point {
  x: number;
  y: number;
}

export interface PlatformDef extends Rect {
  /**
   * Visual style. With a tiled theme, 'ground' and 'rock' are drawn with the
   * theme's terrain tiles; 'floating' uses `sprite` when given.
   */
  style?: 'ground' | 'floating' | 'rock';
  /** Only solid from above (can jump through from below). */
  oneWay?: boolean;
  /** Decor sprite stretched over the platform (island, log…), top on the walkable line. */
  sprite?: string;
}

/** Purely visual sprite placed in the level (trees, bushes, vines…). */
export interface DecorDef {
  /** Prop name (theme prop set) or any loaded texture key. */
  key: string;
  /** Bottom-centre position (use `anchor: 'top'` to hang it from x/y instead). */
  x: number;
  y: number;
  scale?: number;
  /** Vertical scale when different from `scale` (stretched shades…). */
  scaleY?: number;
  flipX?: boolean;
  /** back = behind platforms, mid = behind objects (default), front = in front of the characters. */
  layer?: 'back' | 'mid' | 'front';
  anchor?: 'bottom' | 'top';
  tint?: number;
  alpha?: number;
  /** px (in source-texture units) the sprite is sunk into the ground, so roots are hidden behind the terrain. */
  sink?: number;
  /** Slow sway (leaves, vines). */
  sway?: boolean;
}

/** Non-playable character shown in the level (e.g. Georges waiting at the end). */
export interface NpcDef {
  character: 'human' | 'dog';
  x: number;
  y: number;
  facing?: 1 | -1;
}

export type LevelObjectDef =
  | { type: 'biscuit'; x: number; y: number; hidden?: boolean }
  | { type: 'crate'; x: number; y: number; size?: number }
  | { type: 'lever'; x: number; y: number; targets: string[]; id?: string }
  | { type: 'gate'; id: string; x: number; y: number; width: number; height: number; skin?: string }
  /**
   * The opening of a tunnel (only characters with the `squeeze` ability fit).
   * The surrounding walls are regular platforms / gates; this object draws the
   * tunnel and checks that its height really excludes non-squeezing characters.
   */
  | { type: 'narrowPassage'; x: number; y: number; width: number; height: number; style?: 'stone' | 'burrow' }
  | { type: 'digSpot'; x: number; y: number; reward?: 'biscuit' | 'none' }
  | { type: 'barkTarget'; x: number; y: number; targets: string[]; radius?: number; skin?: string }
  /** Springy mushroom: landing on it launches the character `height` px up. */
  | { type: 'bouncePad'; x: number; y: number; height: number; skin?: string; scale?: number }
  | {
      type: 'movingPlatform';
      id?: string;
      x: number;
      y: number;
      width: number;
      height: number;
      /** Second end point of the path (top-left position). */
      to: Point;
      speed: number;
      /** Pause at each end (s). */
      wait?: number;
      startsActive?: boolean;
      sprite?: string;
    }
  | { type: 'hazard'; x: number; y: number; width: number; height: number; skin?: string }
  | { type: 'checkpoint'; x: number; y: number; skin?: string }
  /** `hidden`: no flag / frame drawn (e.g. the goal is reaching an NPC). */
  | { type: 'goal'; x: number; y: number; width: number; height: number; hidden?: boolean }
  | { type: 'sign'; x: number; y: number; text: string; skin?: string };

export interface LevelTheme {
  /** Key used to name the generated tileset textures. */
  tileset: string;
  skyTop: number;
  skyBottom: number;
  hillsFar: number;
  hillsNear: number;
  groundTop: number;
  groundTopLight: number;
  groundFill: number;
  groundFillDark: number;
  rock: number;
  /** Full-screen illustrated backdrop (texture key), replaces sky + hills. */
  backdrop?: string;
  /** Terrain tile atlas (texture key) used for 'ground' / 'rock' platforms. */
  tiles?: string;
  /** Prefix of the theme's prop textures (`<prefix><name>`). */
  propPrefix?: string;
}

export interface LevelDefinition {
  id: string;
  name: string;
  width: number;
  height: number;
  theme: LevelTheme;
  spawns: { human: Point; dog: Point };
  startCharacter: 'human' | 'dog';
  /** Characters the player controls (default: both). */
  playable?: ('human' | 'dog')[];
  npcs?: NpcDef[];
  decor?: DecorDef[];
  /** Story text: shown when the level starts / on the end panel. */
  story?: {
    intro: string[];
    outroTitle: string;
    outro: string[];
    /** Full-screen end picture (texture key) shown instead of the plain panel. */
    outroImage?: string;
  };
  /** Level started by the end screen's "Niveau suivant" button (none yet: the button stays disabled). */
  next?: string;
  platforms: PlatformDef[];
  objects: LevelObjectDef[];
}
