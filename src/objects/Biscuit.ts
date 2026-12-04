import Phaser from 'phaser';
import { Sfx } from '../audio/Sfx';
import { HIGHLIGHT, highlight } from '../utils/highlight';
import { DEPTH, FONT } from '../config/gameConfig';

/**
 * Collectible biscuit. `hidden` biscuits are invisible and cannot be collected
 * until revealed (by the dog's sniff).
 */
export class Biscuit extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.Body;
  collected = false;
  hidden: boolean;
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
    if (this.collected || this.hidden) return false;
    this.collected = true;
    Sfx.play(this.scene, 'biscuit');
    this.body.enable = false;
    this.bob?.stop();
    const s = this.scene;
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
