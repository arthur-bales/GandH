import Phaser from 'phaser';

/**
 * How much is drawn:
 *  2  everything
 *  1  no final pass (bloom, relief, colour grading)
 *  0  no light map and no particles either: shadows and occlusion only
 */
export type Tier = 0 | 1 | 2;

/** Slower than this (ms per frame, on average): something has to go. */
const TOO_SLOW = 21;
/** Frames averaged before deciding. */
const WINDOW = 120;
/** Frames ignored after a level starts or a change (loading, warm-up). */
const WARM_UP = 60;

const params = new URLSearchParams(window.location.search);
const FORCED: Record<string, Tier> = { off: 0, low: 0, medium: 1, high: 2 };
const forced: Tier | undefined = params.has('nofx') ? 0 : FORCED[params.get('fx') ?? ''];

/**
 * Keeps the game smooth: the effects step down by themselves on a device that cannot
 * follow. If that does not make it faster (a phone in low power mode is held at 30
 * frames per second whatever is drawn), they come back for good.
 * `?fx=high|medium|low` in the URL sets the level by hand.
 */
class QualityMonitor {
  tier: Tier = forced ?? 2;
  private locked = forced !== undefined;
  private frames = -WARM_UP;
  private total = 0;
  private last = 0;
  /** Average measured with every effect on. */
  private reference = 0;

  /** The renderer cannot do it (no WebGL). */
  limit(tier: Tier): void {
    this.tier = Math.min(this.tier, tier) as Tier;
    this.locked = true;
  }

  /** A level starts: loading must not count. */
  restart(): void {
    this.frames = -WARM_UP;
    this.total = 0;
    this.last = 0;
  }

  /** Once per frame; true when the tier has just changed. */
  tick(): boolean {
    if (this.locked) return false;
    const now = performance.now();
    const ms = now - this.last;
    this.last = now;
    if (ms > 250) return false; // tab hidden, loading…
    if (++this.frames <= 0) return false;
    this.total += ms;
    if (this.frames < WINDOW) return false;
    const mean = this.total / this.frames;
    this.frames = -WARM_UP;
    this.total = 0;
    return this.decide(mean);
  }

  private decide(mean: number): boolean {
    if (mean <= TOO_SLOW) return false;
    if (this.tier === 2) {
      this.reference = mean;
      this.tier = 1;
      return true;
    }
    if (this.tier === 1) {
      this.tier = 0;
      return true;
    }
    this.locked = true;
    if (mean < this.reference * 0.85) return false;
    this.tier = 2; // no gain: the effects were not the cause
    return true;
  }
}

export const Quality = new QualityMonitor();

export function hasWebGL(scene: Phaser.Scene): boolean {
  return scene.sys.game.renderer.type === Phaser.WEBGL;
}
