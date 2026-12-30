/**
 * Every setting of the visual effects (src/render/): lighting, shadows, atmosphere,
 * bloom and colour grading. Nothing here changes the gameplay: turning everything
 * off (`?fx=off`) gives the same game, drawn flat.
 */

/** Multiplier of the picture's colours, per channel: 1 = as drawn, 0.8 = darker, 1.2 = brighter (at most 2). */
export type Rgb = readonly [number, number, number];

/** Ambient light at a point of the level (`at`: 0 = start, 1 = end); blended in between. */
export interface AmbientStop {
  at: number;
  color: Rgb;
}

/** Final pass over the picture (never blurs or moves a pixel). */
export interface Grade {
  /** 1 = unchanged. */
  contrast: number;
  /** 1 = unchanged. */
  saturation: number;
  /** Colour added to the dark areas. */
  shadows: Rgb;
  /** Multiplier of the bright areas. */
  highlights: Rgb;
  /** Darkening of the corners, 0..1. */
  vignette: number;
  /** Strength of the bloom. Only what a light shines on can bloom: a white van in daylight does not. */
  bloom: number;
  /** Brightness (0..1) from which a lit pixel blooms. */
  bloomThreshold: number;
  /** Relief given to the textures by the lights near them (light stand-in for normal maps). */
  relief: number;
}

export interface Motes {
  count: number;
  colors: number[];
  /** Pixels per second: drift of the wind. */
  wind: number;
  rise: number;
  alpha: number;
  size: [number, number];
  /** Fireflies blink, dust does not. */
  blink: boolean;
}

export interface VisualPreset {
  ambient: AmbientStop[];
  grade: Grade;
  motes: Motes;
}

/** Shared strengths. */
export const FX = {
  /** The light map is drawn at this fraction of the screen (lights are smooth: nothing is lost). */
  lightMapScale: 0.25,
  shadow: {
    color: 0x120c20,
    /** Opacity of a contact shadow, feet on the ground. */
    alpha: 0.5,
    /** Above this height (px) a character no longer casts a visible shadow. */
    maxHeight: 460,
    /** Size of the shadow at that height (1 = as on the ground). */
    minScale: 0.42,
    /** How far a nearby lamp pushes the shadows away (px). */
    lightPush: 16,
  },
  ao: {
    color: 0x140c22,
    /** The ground gets darker with depth. */
    depth: 0.62,
    /** Foot of the walls and underside of the cliffs. */
    corner: 0.5,
    /** Under the objects standing on the ground. */
    contact: 0.42,
  },
  /** Sway of the vegetation (degrees). */
  sway: { tree: 0.55, bush: 1.3, flower: 2.2 },
};

const FOREST_GRADE: Grade = {
  contrast: 1.07,
  saturation: 1.08,
  shadows: [0.012, 0.008, 0.035],
  highlights: [1.03, 1.0, 0.97],
  vignette: 0.24,
  bloom: 0.55,
  bloomThreshold: 0.45,
  relief: 2.2,
};

const FIREFLIES: Motes = { count: 26, colors: [0xffe9a0, 0xd9f58a, 0xffcf7a], wind: 7, rise: 5, alpha: 0.85, size: [2, 4], blink: true };

export const VISUALS: Record<'forest1' | 'forest2' | 'road3' | 'level4' | 'other', VisualPreset> = {
  // lost at dusk: cold and blue in the deep forest, warmer and warmer toward Georges
  forest1: {
    ambient: [
      { at: 0, color: [0.86, 0.85, 1.02] },
      { at: 0.45, color: [0.74, 0.79, 1.0] },
      { at: 0.75, color: [0.82, 0.82, 0.98] },
      { at: 1, color: [1.08, 0.97, 0.88] },
    ],
    grade: FOREST_GRADE,
    motes: FIREFLIES,
  },
  // the same forest, that opens up onto the evening sun
  forest2: {
    ambient: [
      { at: 0, color: [0.86, 0.88, 0.98] },
      { at: 0.55, color: [0.76, 0.82, 0.95] },
      { at: 0.8, color: [0.96, 0.92, 0.9] },
      { at: 0.95, color: [1.18, 1.04, 0.86] },
    ],
    grade: { ...FOREST_GRADE, highlights: [1.04, 1.01, 0.95] },
    motes: FIREFLIES,
  },
  // leaves in full daylight, gets home at sunset
  road3: {
    ambient: [
      { at: 0, color: [1.0, 1.0, 1.0] },
      { at: 0.45, color: [1.05, 1.0, 0.93] },
      { at: 0.75, color: [1.05, 0.88, 0.76] },
      { at: 0.93, color: [0.95, 0.76, 0.8] },
    ],
    grade: { contrast: 1.05, saturation: 1.04, shadows: [0.008, 0.008, 0.024], highlights: [1.01, 1.0, 1.0], vignette: 0.15, bloom: 0.5, bloomThreshold: 0.5, relief: 1.2 },
    motes: { count: 18, colors: [0xfff6d0, 0xffffff, 0xd8f0a0], wind: -46, rise: 3, alpha: 0.55, size: [2, 3], blink: false },
  },
  // evening in the living room, two lamps on
  level4: {
    ambient: [{ at: 0, color: [0.7, 0.65, 0.73] }],
    grade: { contrast: 1.05, saturation: 1.05, shadows: [0.014, 0.004, 0.026], highlights: [1.04, 1.0, 0.95], vignette: 0.26, bloom: 0.22, bloomThreshold: 0.75, relief: 1.4 },
    motes: { count: 20, colors: [0xffe2b0, 0xffffff], wind: 4, rise: -3, alpha: 0.42, size: [2, 3], blink: false },
  },
  // test level
  other: {
    ambient: [{ at: 0, color: [1, 1, 1] }],
    grade: { contrast: 1.03, saturation: 1.02, shadows: [0, 0, 0.01], highlights: [1, 1, 1], vignette: 0.1, bloom: 0.3, bloomThreshold: 0.6, relief: 0 },
    motes: { count: 0, colors: [0xffffff], wind: 0, rise: 0, alpha: 0, size: [2, 2], blink: false },
  },
};
