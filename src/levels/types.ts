import type { EndScreenLayout } from '../ui/EndScreen';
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
  /** Additive blending (light rays, glows). */
  blend?: 'add';
}

/** When a contextual hint stops showing for good. */
export interface HintDone {
  /** After the first character switch. */
  switched?: boolean;
  /** Once this gate / moving platform has been opened / started (at least once). */
  opened?: string;
  /** Once a character (or both) went further right than x (and above maxY, if given). */
  passed?: { who: 'human' | 'dog' | 'both' | 'any'; x: number; maxY?: number };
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
  /**
   * Heavy block only Georges can push. `skin`: theme prop drawn instead of the
   * wooden crate. `stopX`: its right side cannot be pushed past this x.
   */
  | { type: 'crate'; x: number; y: number; size?: number; skin?: string; stopX?: number }
  /**
   * Stone slab that keeps its target gates open while something heavy stands on
   * it (Georges or a pushed block; Harley is too light). Gates close again when
   * it is released, unless something else opened them for good.
   */
  | { type: 'pressurePlate'; x: number; y: number; targets: string[] }
  /**
   * Short contextual tutorial bubble (no board). Shown when the active character
   * is within `range` px horizontally (and is `for`, if given); hidden for good
   * once `done` is met. `{switch}`, `{interact}`, `{bark}`, `{sniff}` are replaced
   * by the right key / button name (keyboard or touch).
   */
  | { type: 'hint'; x: number; y: number; text: string; for?: 'human' | 'dog'; range?: number; done?: HintDone; /** Only shown once this is met. */ after?: HintDone }
  /** `skin`: 'forest' for the wooden lever (default: provisional metal one). */
  | { type: 'lever'; x: number; y: number; targets: string[]; id?: string; skin?: string }
  /** `tile`: the skin is repeated vertically at the gate's width (stacked stone blocks) instead of stretched. */
  | { type: 'gate'; id: string; x: number; y: number; width: number; height: number; skin?: string; tile?: boolean }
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
    /** Where the stats and buttons sit on the end picture (fractions). */
    outroLayout?: EndScreenLayout;
  };
  /**
   * Vehicle waiting at the exit (bottom-centre position). Reaching the goal plays
   * the departure: the characters get in and it drives away.
   */
  exitVehicle?: { key: string; x: number; y: number; scale: number; flipX?: boolean };
  /** Level started by the end screen's "Niveau suivant" button (none yet: the button stays disabled). */
  next?: string;
  platforms: PlatformDef[];
  objects: LevelObjectDef[];
}

// ---------------------------------------------------------------------------
// Driving levels (level 3: the Trafic on the road home). A different gameplay,
// played by DriveScene; pure data as well.

/** Protester standing on the road. */
export interface DrivingEnemyDef {
  x: number;
  /**
   * static: waves a placard on the spot · pacer: stop-and-go, marches `range` px then
   * stops to shout · marcher: starts marching along the road once the van is close.
   * (They always face right as drawn: mirroring them would mirror their placards.)
   */
  kind: 'static' | 'pacer' | 'marcher';
  /** Placard pose for standing protesters (default: alternates). */
  pose?: 'sign_tall' | 'sign_small';
  range?: number;
  /** Walking speed (px/s). */
  speed?: number;
}

/** Something lying across the road, to be jumped from the bump before it. */
export interface DrivingObstacleDef {
  x: number;
  kind: 'log' | 'rocks';
}

/** Scenery standing on the grass verge behind the road (`back`) or in front of it (`front`). */
export interface DrivingPropDef {
  /** Road prop name (tools/process_road.py) or any loaded texture key. */
  key: string;
  x: number;
  scale?: number;
  flipX?: boolean;
  layer?: 'back' | 'front';
}

export interface DrivingLevelDefinition {
  kind: 'driving';
  id: string;
  name: string;
  /** Length of the road (px). */
  width: number;
  /** Van start position (bottom-centre x). */
  startX: number;
  /** Checkered lines painted across the road. */
  lines: number[];
  enemies: DrivingEnemyDef[];
  /**
   * Biscuits. `h` = height above the road surface (≈70: on the van's way), or `lift` =
   * height above the flat road (biscuits in the air above a bump, reached by flying off it).
   */
  biscuits: { x: number; h?: number; lift?: number }[];
  /** Raised road pieces (left edge x): the van follows them and takes off when fast. */
  bumps: number[];
  /** Running into one is an accident: back to the last checkpoint. */
  obstacles: DrivingObstacleDef[];
  /** Flags (x) the van starts again from after an accident (before the first one: from the start). */
  checkpoints: number[];
  /** Speed-camera zones (km/h limit). Over the limit inside the zone: flashed, the fine costs biscuits. */
  speedZones: { x0: number; x1: number; limit: number; fine: number }[];
  props: DrivingPropDef[];
  /** Messages shown once when the van passes x. */
  hints: { x: number; text: string }[];
  /** The house (bottom-centre x). The van stops in front of it. */
  house: { x: number; stopX: number };
  /** The player hands over to the autopilot from here (arrival). */
  arrivalX: number;
  story: {
    dialog: { who: 'human' | 'dog'; text: string }[];
    outroTitle: string;
    outro: string[];
    /** Full-screen end picture (texture key) shown instead of the plain panel. */
    outroImage?: string;
    /** Where the stats and buttons sit on the end picture (fractions). */
    outroLayout?: EndScreenLayout;
    /** Comic page shown between this level's end screen and the next level (texture key). */
    nextIntroImage?: string;
  };
  /** Level unlocked at the end (may not exist yet). */
  next?: string;
}

/** A boss fight in a single room (BossScene): Harley against one boss. */
export interface BossLevelDefinition {
  kind: 'boss';
  id: string;
  name: string;
  story: {
    /** Bubbles of the intro, in order (who speaks, text). */
    intro: { who: 'boss' | 'dog'; text: string }[];
    /** Lines the boss shouts when he taunts Harley (picked at random). */
    taunts: string[];
    /** Shown above Harley when the fight starts (desktop / touch). */
    help: { keys: string; touch: string };
    outroTitle: string;
    outro: string[];
    /** Full-screen end picture (texture key) shown instead of the plain panel. */
    outroImage?: string;
    /** Where the stats and buttons sit on the end picture (fractions). */
    outroLayout?: EndScreenLayout;
    defeatTitle: string;
    defeat: string;
  };
  /** Level unlocked at the end (may not exist yet). */
  next?: string;
}
