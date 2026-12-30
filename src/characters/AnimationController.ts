import Phaser from 'phaser';
import type { CharacterId } from '../config/characters';
import { ANIMATION_SETTINGS, animKey, type AnimName, type AnimationSettings } from '../config/animations';
import { DEBUG } from '../config/gameConfig';

interface ActionState {
  name: AnimName;
  settings: AnimationSettings;
  onComplete?: () => void;
  timer?: Phaser.Time.TimerEvent;
  /** Stops waiting for the end of the animation. */
  unlisten?: () => void;
}

export interface LocomotionState {
  onGround: boolean;
  vx: number;
  vy: number;
  maxSpeed: number;
}

/**
 * Chooses and plays a character's animation.
 *  - Locomotion (idle/run/jump/fall) is derived from physics state every frame,
 *    but `play` is only called when the resolved animation actually changes.
 *  - Contextual actions (landing, bark, dig, hurt…) take priority and are not
 *    interrupted unless flagged `interruptible`, or overridden by a higher priority.
 *  - Missing animations resolve through their fallback chain (warning logged once).
 */
export class AnimationController {
  private current: string | null = null;
  private action: ActionState | null = null;
  private warned = new Set<string>();
  private settings: Partial<Record<AnimName, AnimationSettings>>;
  private wasRunning = false;

  constructor(
    private sprite: Phaser.GameObjects.Sprite,
    private character: CharacterId,
    private available: Set<AnimName>,
  ) {
    this.settings = ANIMATION_SETTINGS[character];
  }

  get actionName(): AnimName | null {
    return this.action?.name ?? null;
  }

  get movementLocked(): boolean {
    return !!this.action?.settings.lockMovement;
  }

  /** Resolve a requested animation to one that exists, following fallbacks. */
  resolve(name: AnimName): AnimName | null {
    if (this.available.size === 0) return null; // no spritesheet at all (reported once at load)
    let n: AnimName | undefined = name;
    const seen = new Set<AnimName>();
    while (n && !seen.has(n)) {
      if (this.available.has(n)) {
        if (n !== name && !this.warned.has(name)) {
          this.warned.add(name);
          console.warn(`[anim] ${this.character}: "${name}" missing → fallback "${n}"`);
        }
        return n;
      }
      seen.add(n);
      n = this.settings[n]?.fallback ?? (n === 'idle' ? undefined : 'idle');
    }
    if (!this.warned.has(name)) {
      this.warned.add(name);
      console.warn(`[anim] ${this.character}: "${name}" missing and no fallback available`);
    }
    return null;
  }

  private playKey(name: AnimName | null, restart = false): void {
    if (!name) return;
    const key = animKey(this.character, name);
    if (!restart && this.current === key) return;
    this.current = key;
    this.sprite.anims.timeScale = 1;
    this.sprite.play(key, !restart);
    if (DEBUG.animations) console.debug(`[anim] ${this.character} → ${name}`);
  }

  /**
   * Plays a contextual (non-locomotion) animation. Returns false if refused
   * because a higher-priority action is running.
   */
  playAction(name: AnimName, onComplete?: () => void): boolean {
    const settings: AnimationSettings = this.settings[name] ?? { fps: 10, loop: false };
    const prio = settings.priority ?? 0;
    if (this.action && (this.action.settings.priority ?? 0) > prio) return false;
    this.endAction(false);

    const resolved = this.resolve(name);
    const state: ActionState = { name, settings, onComplete };
    this.action = state;

    if (resolved) {
      const key = animKey(this.character, resolved);
      this.current = key;
      this.sprite.anims.timeScale = 1;
      this.sprite.play(key);
      const anim = this.sprite.anims.currentAnim;
      if (anim && anim.repeat !== -1) {
        const event = Phaser.Animations.Events.ANIMATION_COMPLETE_KEY + key;
        const done = () => this.action === state && this.endAction(true);
        this.sprite.once(event, done);
        state.unlisten = () => this.sprite.off(event, done);
        return true;
      }
    }
    // Missing or looping animation: end on a timer so gameplay never blocks.
    const frames = settings.frames?.length ?? 4;
    state.timer = this.sprite.scene.time.delayedCall((frames / settings.fps) * 1000, () => {
      if (this.action === state) this.endAction(true);
    });
    return true;
  }

  cancelAction(): void {
    this.endAction(false);
  }

  private endAction(completed: boolean): void {
    const a = this.action;
    if (!a) return;
    this.action = null;
    a.timer?.remove(false);
    a.unlisten?.();
    this.current = null; // force locomotion to re-apply
    if (completed) a.onComplete?.();
  }

  /** Called every frame with the physics state. */
  update(s: LocomotionState, hasMoveInput: boolean, jumped: boolean): void {
    if (this.action) {
      const interruptible = this.action.settings.interruptible;
      if (!(interruptible && (hasMoveInput || jumped || !s.onGround))) return;
      this.endAction(false);
    }

    let next: AnimName;
    if (!s.onGround) {
      next = s.vy < 0 ? 'jump' : 'fall';
    } else {
      // hysteresis avoids flickering between idle and run at low speed
      const speed = Math.abs(s.vx);
      const running = this.wasRunning ? speed > 12 : speed > 30 || (hasMoveInput && speed > 5);
      this.wasRunning = running;
      next = running ? 'run' : 'idle';
    }
    const resolved = this.resolve(next);
    this.playKey(resolved);
    if (resolved === 'run') {
      this.sprite.anims.timeScale = Phaser.Math.Clamp(Math.abs(s.vx) / s.maxSpeed, 0.55, 1.15);
    }
  }
}
