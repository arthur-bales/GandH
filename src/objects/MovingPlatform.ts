import Phaser from 'phaser';
import { HIGHLIGHT, highlight } from '../utils/highlight';
import { DEPTH } from '../config/gameConfig';
import type { Activatable } from './types';

/**
 * Kinematic platform going back and forth between two points. Uses velocity
 * (not teleporting) so Arcade friction carries the characters standing on it.
 */
export class MovingPlatform extends Phaser.Physics.Arcade.Image implements Activatable {
  declare body: Phaser.Physics.Arcade.Body;
  readonly id: string;
  activated: boolean;
  private a: Phaser.Math.Vector2;
  private b: Phaser.Math.Vector2;
  private towardB = true;
  private waitLeft = 0;

  constructor(
    scene: Phaser.Scene,
    id: string,
    x: number,
    y: number,
    w: number,
    h: number,
    to: { x: number; y: number },
    private speed: number,
    private wait: number,
    startsActive: boolean,
    sprite?: { key: string; surface: number },
  ) {
    super(scene, x + w / 2, y + h / 2, sprite?.key ?? 'moving_platform');
    this.id = id;
    this.activated = startsActive;
    scene.add.existing(this);
    scene.physics.add.existing(this);
    if (sprite) {
      // illustrated log: slightly wider than the hitbox, walkable top on the rectangle's top
      const s = (w * 1.12) / this.width;
      this.setScale(s);
      this.body.setSize(w / s, h / s, false);
      const top = sprite.surface * this.height + 4 / s;
      this.body.setOffset((this.width - w / s) / 2, top);
      this.setOrigin(0.5, (top + h / s / 2) / this.height);
      highlight(scene, this, HIGHLIGHT.platform, 3);
    } else {
      this.setDisplaySize(w, h);
      this.body.setSize(64, 28);
    }
    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
    this.body.pushable = false;
    this.body.friction.set(1, 0);
    this.setDepth(DEPTH.objects);
    this.a = new Phaser.Math.Vector2(x + w / 2, y + h / 2);
    this.b = new Phaser.Math.Vector2(to.x + w / 2, to.y + h / 2);
  }

  setActivated(on: boolean): void {
    this.activated = on;
    if (!on) this.body.setVelocity(0, 0);
  }

  step(dt: number): void {
    if (!this.activated) return;
    if (this.waitLeft > 0) {
      this.waitLeft -= dt;
      this.body.setVelocity(0, 0);
      return;
    }
    const target = this.towardB ? this.b : this.a;
    const dx = target.x - this.x;
    const dy = target.y - this.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= this.speed * dt) {
      this.body.setVelocity(dist > 0 ? dx / dt : 0, dist > 0 ? dy / dt : 0);
      this.towardB = !this.towardB;
      this.waitLeft = this.wait;
      return;
    }
    this.body.setVelocity((dx / dist) * this.speed, (dy / dist) * this.speed);
  }
}
