import Phaser from 'phaser';
import { Sfx } from '../audio/Sfx';
import { HIGHLIGHT, highlight } from '../utils/highlight';
import { lightFlash } from '../render/Stage';
import { DEPTH, FONT } from '../config/gameConfig';

/** Biscuits picked up in a row (s between two): each one chimes a little higher. */
const SERIES = { gap: 1.3, step: 0.06, max: 8 };
let series = 0;
let lastPick = -Infinity;

/**
 * Collectible biscuit. `hidden` biscuits are invisible and cannot be collected
 * until revealed (by the dog's sniff).
 */
export class Biscuit extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.Body;
  collected = false;
  hidden: boolean;
  /** Popping out of the ground: not to be picked up yet. */
  private locked = false;
  private bob?: Phaser.Tweens.Tween;

  constructor(scene: Phaser.Scene, x: number, y: number, hidden = false) {
    super(scene, x, y, 'biscuit');
    this.hidden = hidden;
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.body.setAllowGravity(false);
    this.body.setCircle(16, 4, 4);
    this.setDepth(DEPTH.collectibles);
    highlight(scene, this, HIGHLIGHT.collectible, 4);
    if (hidden) {
      this.setAlpha(0);
      this.body.enable = false;
    } else {
      this.startIdle();
    }
  }

  /** Jumps out of the ground (dug up); can be picked up once it falls back. */
  popOut(): void {
    this.bob?.stop();
    this.body.enable = false;
    this.locked = true;
    const y = this.y;
    this.setScale(0.4);
    this.scene.tweens.add({ targets: this, scale: 1, duration: 260, ease: 'Back.easeOut' });
    this.scene.tweens.add({
      targets: this,
      y: y - 74,
      duration: 260,
      ease: 'Quad.easeOut',
      yoyo: true,
      onYoyo: () => {
        this.locked = false;
        this.body.enable = true;
      },
      onComplete: () => !this.collected && this.startIdle(),
    });
  }

  /** Idle animation: gentle bobbing + wobble. */
  private startIdle(): void {
    const baseY = this.y;
    this.bob = this.scene.tweens.add({
      targets: this,
      y: baseY - 8,
      angle: { from: -6, to: 6 },
      duration: 900 + Math.random() * 200,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
      delay: Math.random() * 400,
    });
  }

  reveal(): void {
    if (!this.hidden || this.collected) return;
    this.hidden = false;
    this.body.enable = true;
    this.setScale(0.2);
    Sfx.play(this.scene, 'reveal');
    this.scene.tweens.add({ targets: this, alpha: 1, scale: 1, duration: 450, ease: 'Back.easeOut' });
    const sparkle = this.scene.add.particles(this.x, this.y, 'spark', {
      speed: { min: 40, max: 120 },
      lifespan: 600,
      scale: { start: 1, end: 0 },
      quantity: 10,
      emitting: false,
    });
    sparkle.setDepth(DEPTH.effects).explode(12);
    this.scene.time.delayedCall(800, () => sparkle.destroy());
    this.startIdle();
  }

  /** Returns false if it cannot be collected right now. */
  collect(): boolean {
    if (this.collected || this.hidden || this.locked) return false;
    this.collected = true;
    const now = this.scene.time.now / 1000;
    series = now >= lastPick && now - lastPick < SERIES.gap ? Math.min(series + 1, SERIES.max) : 0;
    lastPick = now;
    Sfx.play(this.scene, 'biscuit', { chime: 1 + series * SERIES.step });
    this.body.enable = false;
    lightFlash(this.scene, this.x, this.y, 0xffd27a, 150, 0.7, 380);
    const s = this.scene;
    s.tweens.killTweensOf(this); // idle, reveal or pop animation still running
    // collect animation: pop up, spin, fade + sparkles + "+1"
    s.tweens.add({
      targets: this,
      y: this.y - 50,
      scale: 1.5,
      angle: 360,
      alpha: 0,
      duration: 420,
      ease: 'Cubic.easeOut',
      onComplete: () => this.destroy(),
    });
    const p = s.add.particles(this.x, this.y, 'spark', {
      speed: { min: 60, max: 180 },
      lifespan: 500,
      scale: { start: 0.9, end: 0 },
      tint: [0xffd166, 0xffffff, 0xf4a259],
      emitting: false,
    });
    p.setDepth(DEPTH.effects).explode(10);
    s.time.delayedCall(700, () => p.destroy());
    const t = s.add
      .text(this.x, this.y - 20, '+1', { fontFamily: FONT, fontSize: '34px', fontStyle: 'bold', color: '#fff3b0', stroke: '#7a4a1f', strokeThickness: 7 })
      .setOrigin(0.5)
      .setDepth(DEPTH.effects);
    s.tweens.add({ targets: t, y: t.y - 40, alpha: 0, duration: 700, onComplete: () => t.destroy() });
    return true;
  }
}
