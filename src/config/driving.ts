/**
 * Arcade driving tuning (level 3 and any later driving level). World units are
 * pixels and seconds; the HUD shows km/h = px/s ÷ KMH.
 */
export const DRIVING = {
  vehicle: {
    /** Sprite scale of the Trafic (640×303 texture). */
    scale: 0.5,
    /** px/s. */
    maxSpeed: 760,
    /** Cruising speed reached without touching anything (the van keeps rolling gently). */
    idleSpeed: 0,
    /** Throttle acceleration (px/s²), strongest at low speed. */
    acceleration: 620,
    /** Fraction of the acceleration left at top speed (progressive feel). */
    accelerationAtTop: 0.3,
    /** Brake deceleration (px/s²): reactive. */
    brake: 1500,
    /** Rolling resistance when coasting (px/s²). */
    drag: 170,
    /** Gravity on the road (keeps the van glued to small slopes) and in the air (floatier, arcade jumps). */
    gravity: 2300,
    airGravity: 1500,
    /** Leaving the top of a ramp: upward kick = speed × kick (arcade "tremplin"). */
    kick: 0.95,
    /** Minimum speed for the ramp kick (slower: the van just rolls over the bump). */
    kickSpeed: 420,
    /** Slope effect on speed (uphill slows, downhill speeds up). */
    slopeFactor: 520,
    /** Hit box (world px, relative to the van's bottom-centre). */
    hitbox: { width: 290, height: 120 },
  },
  /** Balance in the air, as in a trials bike game (angles in rad, negative = nose up). */
  trial: {
    /** Rotation given by the throttle (nose up) and the brake (nose down), rad/s². */
    throttleTorque: 1.8,
    brakeTorque: 2.2,
    /** No pedal: the van levels itself, like a damped spring (pull per rad, damping per rad/s). */
    levelPull: 8,
    levelDamping: 4,
    /** Taking off with the throttle down makes the van rear up (rad/s). */
    takeOffSpin: 0.2,
    maxSpin: 3.2,
    /** Difference with the road's angle on landing: beyond = accident / within = perfect. */
    crashAngle: 0.8,
    perfectAngle: 0.18,
    /** Shorter hops never count (s). */
    minAirTime: 0.4,
    /** Speed won by a perfect landing (px/s). */
    boost: 90,
    /** Biscuits lost in an accident, and time before starting again (ms). */
    crashFine: 1,
    respawnDelay: 1300,
  },
  /** Below this speed the protesters stand firm and the van bounces back. */
  knockoutSpeed: 180,
  /** Speed kept after knocking someone over (fraction). */
  hitSpeedKeep: 0.86,
  /** Horn (Space): cooldown and reach ahead of the van. */
  horn: { cooldown: 1.2, reach: 520, freeze: 0.9 },
  /** Displayed km/h = px/s ÷ this. */
  kmh: 6,
  camera: {
    /** Van position on screen (fraction of the width) when stopped / at top speed. */
    anchorSlow: 0.3,
    anchorFast: 0.2,
    lerp: 5,
  },
} as const;

export const KMH = (pxPerSecond: number) => Math.round(pxPerSecond / DRIVING.kmh);
