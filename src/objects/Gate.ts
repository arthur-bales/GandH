import Phaser from 'phaser';
import { HIGHLIGHT, highlight, unhighlight } from '../utils/highlight';
import { DEPTH } from '../config/gameConfig';
import type { Activatable } from './types';

/** Solid barrier that retracts upward when activated. */
export class Gate implements Activatable {
  readonly id: string;
  activated = false;
  readonly sprite: Phaser.GameObjects.TileSprite | Phaser.GameObjects.Image;
  private baseScaleY = 1;
  readonly body: Phaser.Physics.Arcade.StaticBody;

  constructor(private scene: Phaser.Scene, id: string, x: number, y: number, w: number, h: number, skin?: string) {
    this.id = id;
    if (skin) {
      // a single illustrated door stretched over the gate rectangle
      this.sprite = scene.add.image(x, y, skin).setOrigin(0, 0).setDisplaySize(w, h).setDepth(DEPTH.objects);
    } else {
      const tex = w > 60 ? 'stone_door' : 'gate';
      this.sprite = scene.add.tileSprite(x, y, w, h, tex).setOrigin(0, 0).setDepth(DEPTH.objects);
    }
    this.baseScaleY = this.sprite.scaleY;
    if (skin) highlight(scene, this.sprite as Phaser.GameObjects.Image, HIGHLIGHT.magic, 2.5);
    scene.physics.add.existing(this.sprite, true);
    this.body = this.sprite.body as Phaser.Physics.Arcade.StaticBody;
  }

  setActivated(on: boolean): void {
    if (on === this.activated) return;
    this.activated = on;
    this.scene.tweens.killTweensOf(this.sprite);
    if (on) {
      this.body.enable = false;
      if (this.sprite instanceof Phaser.GameObjects.Image) unhighlight(this.sprite);
      this.scene.tweens.add({ targets: this.sprite, scaleY: this.baseScaleY * 0.06, alpha: 0.3, duration: 700, ease: 'Cubic.easeInOut' });
      this.scene.cameras.main.shake(180, 0.003);
    } else {
      this.scene.tweens.add({
        targets: this.sprite,
        scaleY: this.baseScaleY,
        alpha: 1,
        duration: 500,
        ease: 'Bounce.easeOut',
        onComplete: () => (this.body.enable = true),
      });
    }
  }
}
