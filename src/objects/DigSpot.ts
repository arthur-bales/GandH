import Phaser from 'phaser';
import { Sfx } from '../audio/Sfx';
import { HIGHLIGHT, highlight, unhighlight } from '../utils/highlight';
import { DEPTH } from '../config/gameConfig';
import type { Character } from '../characters/Character';
import type { Interactable } from './types';

/** Soft-earth mound the dog can dig. Optionally hides a biscuit. */
export class DigSpot implements Interactable {
  readonly area: Phaser.Geom.Rectangle;
  readonly promptPosition: Phaser.Math.Vector2;
  readonly needsGround = true;
  dug = false;
  private mound: Phaser.GameObjects.Image;

  constructor(
    private scene: Phaser.Scene,
    private x: number,
    private y: number,
    private onReward: (x: number, y: number) => void,
  ) {
    this.mound = scene.add.image(x, y + 4, 'dig_spot').setOrigin(0.5, 1).setDepth(DEPTH.objects);
    highlight(scene, this.mound, HIGHLIGHT.action, 5);
    this.area = new Phaser.Geom.Rectangle(x - 80, y - 90, 160, 100);
    this.promptPosition = new Phaser.Math.Vector2(x, y - 70);
  }

  canInteract(c: Character): boolean {
    return !this.dug && c.has('dig');
  }

  promptText(c: Character): string {
    return c.has('dig') ? 'Creuser' : 'Harley pourrait creuser ici';
  }

  interact(c: Character): void {
    if (!this.canInteract(c)) return;
    this.dug = true;
    Sfx.play(this.scene, 'dig');
    c.facing = this.x >= c.x ? 1 : -1;
    const dirt = this.scene.add.particles(this.x, this.y - 10, 'dot', {
      speed: { min: 80, max: 220 },
      angle: { min: 200, max: 340 },
      gravityY: 600,
      lifespan: 700,
      scale: { start: 1.2, end: 0.4 },
      tint: [0x8b5e34, 0x6b4423, 0xa47148],
      frequency: 40,
    });
    dirt.setDepth(DEPTH.effects);
    // the hole is dug even if the animation is cut short: the biscuit is never lost
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      this.finish();
    };
    c.playAction('dig', finish);
    this.scene.time.delayedCall(1000, finish);
    // safety: never leave the emitter running
    this.scene.time.delayedCall(900, () => dirt.stop());
    this.scene.time.delayedCall(2000, () => dirt.destroy());
  }

  private finish(): void {
    this.scene.tweens.add({
      targets: this.mound,
      scaleY: 0.2,
      alpha: 0,
      duration: 250,
      onComplete: () => {
        unhighlight(this.mound);
        this.mound.setTexture('dug_hole').setScale(1).setAlpha(1).setOrigin(0.5, 0.7);
      },
    });
    this.onReward(this.x, this.y - 30);
  }
}
