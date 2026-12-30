import Phaser from 'phaser';
import type { Character } from '../characters/Character';
import type { Fx } from '../utils/Fx';

/** A bush or a tuft of grass that bends and loses a few leaves when a character runs through it. */
export class Foliage {
  /** Decor props that react. */
  static readonly KEYS = new Set(['grass_tuft', 'plant_leaves', 'bush', 'bush_round', 'flowers', 'flower_pink']);
  /** Who is in the plant now (it reacts when they enter, not all along). */
  private inside = new Set<Character>();
  private readonly reach: number;

  constructor(private scene: Phaser.Scene, private img: Phaser.GameObjects.Image) {
    this.reach = img.displayWidth * 0.28;
  }

  update(chars: readonly Character[], fx: Fx): void {
    for (const c of chars) {
      const near = Math.abs(c.x - this.img.x) < this.reach && c.y > this.img.y - 70 && c.y < this.img.y + 20;
      if (!near) {
        this.inside.delete(c);
        continue;
      }
      const vx = c.body.velocity.x;
      if (this.inside.has(c) || Math.abs(vx) < 100) continue;
      this.inside.add(c);
      this.scene.tweens.killTweensOf(this.img);
      this.scene.tweens.add({
        targets: this.img,
        angle: { from: Math.sign(vx) * 7, to: 0 },
        duration: 900,
        ease: 'Elastic.easeOut',
      });
      fx.leaves(this.img.x, this.img.y - this.img.displayHeight * 0.5, 4);
    }
  }
}
