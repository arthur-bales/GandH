import Phaser from 'phaser';
import { DEPTH } from '../config/gameConfig';
import type { Character } from '../characters/Character';
import type { Activatable, Interactable } from './types';

/** A bell that rings when the dog barks nearby, toggling its targets. */
export class BarkTarget implements Interactable {
  readonly area: Phaser.Geom.Rectangle;
  readonly promptPosition: Phaser.Math.Vector2;
  triggered = false;
  private bell: Phaser.GameObjects.Image;

  constructor(
    private scene: Phaser.Scene,
    readonly x: number,
    readonly y: number,
    readonly radius: number,
    private targets: Activatable[],
    private requestBark: (c: Character) => void,
  ) {
    this.bell = scene.add.image(x, y, 'bell').setOrigin(0.5, 1).setDepth(DEPTH.objects);
    this.area = new Phaser.Geom.Rectangle(x - radius, y - 200, radius * 2, 210);
    this.promptPosition = new Phaser.Math.Vector2(x, y - 140);
  }

  canInteract(c: Character): boolean {
    return c.has('bark');
  }

  promptText(c: Character): string {
    return c.has('bark') ? 'Aboyer' : 'Un aboiement ferait sonner la cloche';
  }

  interact(c: Character): void {
    this.requestBark(c);
  }

  /** Called by the ability system when a bark happens at (x, y). */
  hearBark(x: number, y: number): boolean {
    if (Phaser.Math.Distance.Between(x, y, this.x, this.y) > this.radius) return false;
    this.scene.tweens.add({ targets: this.bell, angle: { from: -18, to: 18 }, duration: 120, yoyo: true, repeat: 3, onComplete: () => this.bell.setAngle(0) });
    if (!this.triggered) {
      this.triggered = true;
      this.targets.forEach((t) => t.setActivated(true));
    }
    return true;
  }
}
