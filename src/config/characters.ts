/**
 * Per-character gameplay settings: physics feel, hitbox, display scale, abilities.
 * Tweak values here — the engine reads everything from this file.
 */
export type CharacterId = 'human' | 'dog';

export type Ability =
  | 'pushCrates'
  | 'useLevers'
  | 'dig'
  | 'bark'
  | 'sniff'
  | 'squeeze';

export interface MovementStats {
  /** Max horizontal speed (px/s). */
  maxSpeed: number;
  /** Ground acceleration (px/s²). */
  acceleration: number;
  /** Ground deceleration when no input (px/s²). */
  deceleration: number;
  /** Extra acceleration factor when reversing direction. */
  turnMultiplier: number;
  /** Fraction of acceleration available in the air (0..1). */
  airControl: number;
  /** Peak jump height (px). */
  jumpHeight: number;
  /** Time to reach the peak (s). Gravity and jump velocity are derived from height + time. */
  timeToApex: number;
  /** Gravity multiplier when falling — snappier, less floaty jumps. */
  fallGravityMultiplier: number;
  /** Velocity multiplier applied once when the jump button is released early (variable jump). */
  jumpCutMultiplier: number;
  /** Terminal fall speed (px/s). */
  maxFallSpeed: number;
  /** Grace time to still jump after leaving a ledge (s). */
  coyoteTime: number;
  /** A jump pressed this long before touching the ground still triggers (s). */
  jumpBuffer: number;
  /** Disabled by default, as requested. */
  allowDoubleJump: boolean;
  /** Speed factor while pushing a crate. */
  pushSpeedFactor: number;
}

export interface CharacterDefinition {
  id: CharacterId;
  displayName: string;
  /** Sprite scale applied to the spritesheet frames. */
  displayScale: number;
  /** Collision box in WORLD pixels, bottom-centred on the feet. */
  body: { width: number; height: number };
  movement: MovementStats;
  abilities: Ability[];
  /** Colour used by UI elements (indicator, HUD). */
  uiColor: number;
  /** Minimum air time before a landing animation plays (s). */
  landingMinAirTime: number;
}

export const CHARACTERS: Record<CharacterId, CharacterDefinition> = {
  human: {
    id: 'human',
    displayName: 'Humain',
    displayScale: 0.5,
    body: { width: 44, height: 118 },
    movement: {
      maxSpeed: 270,
      acceleration: 2200,
      deceleration: 2600,
      turnMultiplier: 1.6,
      airControl: 0.75,
      jumpHeight: 140,
      timeToApex: 0.38,
      fallGravityMultiplier: 1.6,
      jumpCutMultiplier: 0.45,
      maxFallSpeed: 950,
      coyoteTime: 0.1,
      jumpBuffer: 0.12,
      allowDoubleJump: false,
      pushSpeedFactor: 0.45,
    },
    abilities: ['pushCrates', 'useLevers'],
    uiColor: 0x4fa3ff,
    landingMinAirTime: 0.45,
  },
  dog: {
    id: 'dog',
    displayName: 'Harley',
    displayScale: 0.42,
    body: { width: 54, height: 50 },
    movement: {
      maxSpeed: 320,
      acceleration: 2600,
      deceleration: 3000,
      turnMultiplier: 1.6,
      airControl: 0.8,
      jumpHeight: 128,
      timeToApex: 0.34,
      fallGravityMultiplier: 1.7,
      jumpCutMultiplier: 0.45,
      maxFallSpeed: 950,
      coyoteTime: 0.1,
      jumpBuffer: 0.12,
      allowDoubleJump: false,
      pushSpeedFactor: 0,
    },
    abilities: ['dig', 'bark', 'sniff', 'squeeze'],
    uiColor: 0xffa53a,
    landingMinAirTime: 0.45,
  },
};

export const CHARACTER_ORDER: CharacterId[] = ['human', 'dog'];
