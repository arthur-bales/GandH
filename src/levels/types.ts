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
  /** Visual style. */
  style?: 'ground' | 'floating' | 'rock';
  /** Only solid from above (can jump through from below). */
  oneWay?: boolean;
}

export type LevelObjectDef =
  | { type: 'biscuit'; x: number; y: number; hidden?: boolean }
  | { type: 'crate'; x: number; y: number; size?: number }
  | { type: 'lever'; x: number; y: number; targets: string[]; id?: string }
  | { type: 'gate'; id: string; x: number; y: number; width: number; height: number }
  /**
   * The opening of a tunnel (only characters with the `squeeze` ability fit).
   * The surrounding walls are regular platforms / gates; this object draws the
   * tunnel and checks that its height really excludes non-squeezing characters.
   */
  | { type: 'narrowPassage'; x: number; y: number; width: number; height: number }
  | { type: 'digSpot'; x: number; y: number; reward?: 'biscuit' | 'none' }
  | { type: 'barkTarget'; x: number; y: number; targets: string[]; radius?: number }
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
    }
  | { type: 'hazard'; x: number; y: number; width: number; height: number }
  | { type: 'checkpoint'; x: number; y: number }
  | { type: 'goal'; x: number; y: number; width: number; height: number }
  | { type: 'sign'; x: number; y: number; text: string };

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
}

export interface LevelDefinition {
  id: string;
  name: string;
  width: number;
  height: number;
  theme: LevelTheme;
  spawns: { human: Point; dog: Point };
  startCharacter: 'human' | 'dog';
  platforms: PlatformDef[];
  objects: LevelObjectDef[];
}
