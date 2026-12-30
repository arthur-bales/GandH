import Phaser from 'phaser';
import { HIGHLIGHT, highlight } from '../utils/highlight';
import { Sfx } from '../audio/Sfx';
import { DEPTH } from '../config/gameConfig';
import type { Character } from '../characters/Character';
import type { Activatable, Interactable } from './types';

/** Lever usable by characters with the `useLevers` ability. Toggles its targets. */
export class Lever implements Interactable {
  readonly area: Phaser.Geom.Rectangle;
  readonly promptPosition: Phaser.Math.Vector2;
  readonly needsGround = true;
  on = false;
  private handle: Phaser.GameObjects.Image;

  constructor(private scene: Phaser.Scene, x: number, y: number, private targets: Activatable[], skin?: string) {
    const k = skin ? `lever_${skin}` : 'lever';
    this.handle = scene.add.image(x, y - 10, `${k}_handle`).setOrigin(0.5, 1).setAngle(-35).setDepth(DEPTH.objects);
    highlight(scene, this.handle, HIGHLIGHT.action, 4);
    scene.add.image(x, y + 4, `${k}_base`).setOrigin(0.5, 1).setDepth(DEPTH.objects);
    this.area = new Phaser.Geom.Rectangle(x - 70, y - 140, 140, 150);
    this.promptPosition = new Phaser.Math.Vector2(x, y - 90);
  }

  canInteract(c: Character): boolean {
    return c.has('useLevers');
  }

  promptText(c: Character): string {
    return this.canInteract(c) ? 'Activer le levier' : 'Seul Georges peut l’activer';
  }

  interact(c: Character): void {
    if (!this.canInteract(c)) return;
    c.facing = this.handle.x >= c.x ? 1 : -1;
    c.playAction('interact');
    this.on = !this.on;
    this.scene.tweens.add({ targets: this.handle, angle: this.on ? 35 : -35, duration: 260, ease: 'Back.easeOut', delay: 90 });
    this.scene.time.delayedCall(110, () => Sfx.play(this.scene, 'lever'));
    this.scene.time.delayedCall(200, () => this.targets.forEach((t) => t.setActivated(this.on)));
  }
}
