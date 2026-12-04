import Phaser from 'phaser';
import { DEPTH } from '../config/gameConfig';
import type { Activatable } from './types';

/** Solid barrier that retracts upward when activated. */
export class Gate implements Activatable {
  readonly id: string;
  activated = false;
  readonly sprite: Phaser.GameObjects.TileSprite;
  readonly body: Phaser.Physics.Arcade.StaticBody;

  constructor(private scene: Phaser.Scene, id: string, x: number, y: number, w: number, h: number) {
    this.id = id;
    const tex = w > 60 ? 'stone_door' : 'gate';
    this.sprite = scene.add.tileSprite(x, y, w, h, tex).setOrigin(0, 0).setDepth(DEPTH.objects);
    scene.physics.add.existing(this.sprite, true);
    this.body = this.sprite.body as Phaser.Physics.Arcade.StaticBody;
  }

  setActivated(on: boolean): void {
    if (on === this.activated) return;
    this.activated = on;
    this.scene.tweens.killTweensOf(this.sprite);
    if (on) {
      this.body.enable = false;
      this.scene.tweens.add({ targets: this.sprite, scaleY: 0.06, duration: 700, ease: 'Cubic.easeInOut' });
      this.scene.cameras.main.shake(180, 0.003);
    } else {
      this.scene.tweens.add({
        targets: this.sprite,
        scaleY: 1,
        duration: 500,
        ease: 'Bounce.easeOut',
        onComplete: () => (this.body.enable = true),
      });
    }
  }
}
