import Phaser from 'phaser';
import { HIGHLIGHT, highlight } from '../utils/highlight';
import type { Fx } from '../utils/Fx';
import { DEPTH } from '../config/gameConfig';
import type { Character } from '../characters/Character';

/**
 * Springy mushroom. Its cap is a one-way platform; landing on it launches the
 * character `height` pixels up (computed from the character's own gravity).
 */
export class BouncePad {
  readonly zone: Phaser.GameObjects.Zone;
  private img: Phaser.GameObjects.Image | null = null;
  private baseScale = 1;
  /** Given by the scene. */
  fx?: Fx;

  constructor(
    private scene: Phaser.Scene,
    x: number,
    y: number,
    readonly height: number,
    skin: string | undefined,
    surface: number,
    scale = 1,
  ) {
    let capTop = y - 40;
    if (skin) {
      this.img = scene.add.image(x, y + 4, skin).setOrigin(0.5, 1).setScale(scale).setDepth(DEPTH.objects);
      this.baseScale = scale;
      highlight(scene, this.img, HIGHLIGHT.bounce, 4);
      capTop = y + 4 - this.img.displayHeight * (1 - surface) + 6;
    } else {
      scene.add.ellipse(x, capTop + 8, 90, 26, 0xc77dff).setDepth(DEPTH.objects);
    }
    const w = this.img ? this.img.displayWidth * 0.75 : 80;
    this.zone = scene.add.zone(x, capTop + 8, w, 16);
    scene.physics.add.existing(this.zone, true);
    const b = this.zone.body as Phaser.Physics.Arcade.StaticBody;
    b.checkCollision.down = false;
    b.checkCollision.left = false;
    b.checkCollision.right = false;
  }

  /** Called on contact: bounces only when the character lands on top. */
  onContact(c: Character): void {
    if (!c.body.touching.down || c.dead) return;
    c.launch(this.height);
    this.fx?.sparkle(c.x, c.y, 7);
    if (!this.img) return;
    const s = this.baseScale;
    this.scene.tweens.killTweensOf(this.img);
    this.img.setScale(s);
    this.scene.tweens.add({ targets: this.img, scaleY: s * 0.78, scaleX: s * 1.12, duration: 70, ease: 'Quad.easeOut',
      onComplete: () => this.img && this.scene.tweens.add({ targets: this.img, scaleX: s, scaleY: s, duration: 520, ease: 'Elastic.easeOut' }) });
  }
}
