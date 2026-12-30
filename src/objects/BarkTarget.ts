import Phaser from 'phaser';
import { HIGHLIGHT, highlight, unhighlight } from '../utils/highlight';
import { lightFlash } from '../render/Stage';
import { DEPTH } from '../config/gameConfig';
import type { Character } from '../characters/Character';
import type { Activatable, Interactable } from './types';

/** A bell that rings when the dog barks nearby, toggling its targets. */
export class BarkTarget implements Interactable {
  readonly area: Phaser.Geom.Rectangle;
  readonly promptPosition: Phaser.Math.Vector2;
  triggered = false;
  private bell: Phaser.GameObjects.Image;
  private glow?: Phaser.GameObjects.Image;

  constructor(
    private scene: Phaser.Scene,
    readonly x: number,
    readonly y: number,
    readonly radius: number,
    private targets: Activatable[],
    private requestBark: (c: Character) => void,
    private skin?: string,
  ) {
    this.bell = scene.add.image(x, y + 4, skin ?? 'bell').setOrigin(0.5, 1).setDepth(DEPTH.objects);
    highlight(scene, this.bell, HIGHLIGHT.magic, 5);
    if (skin) {
      // rune stone: its runes pulse softly, waiting for a bark
      this.bell.setScale(0.85).setTint(0xb8c4d8);
      this.glow = scene.add.image(x, y - this.bell.displayHeight * 0.55, 'soft_glow').setTint(0x6fe7ff).setBlendMode(Phaser.BlendModes.ADD).setScale(1).setAlpha(0.2).setDepth(DEPTH.objects + 1);
      scene.tweens.add({ targets: this.glow, alpha: 0.35, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    this.area = new Phaser.Geom.Rectangle(x - radius, y - 200, radius * 2, 210);
    this.promptPosition = new Phaser.Math.Vector2(x, y - 140);
  }

  canInteract(c: Character): boolean {
    return c.has('bark');
  }

  promptText(c: Character): string {
    if (c.has('bark')) return 'Aboyer';
    return this.skin ? 'Un aboiement réveillerait la pierre' : 'Un aboiement ferait sonner la cloche';
  }

  interact(c: Character): void {
    this.requestBark(c);
  }

  /** Called by the ability system when a bark happens at (x, y). True when it wakes up for the first time. */
  hearBark(x: number, y: number): boolean {
    if (Phaser.Math.Distance.Between(x, y, this.x, this.y) > this.radius) return false;
    if (this.skin) {
      lightFlash(this.scene, this.x, this.y - 62, 0x66dcff, 420, 1, 1100);
      this.bell.clearTint();
      this.scene.tweens.add({ targets: this.bell, x: { from: this.x - 3, to: this.x + 3 }, duration: 50, yoyo: true, repeat: 5, onComplete: () => this.bell.setX(this.x) });
      if (this.glow) {
        this.scene.tweens.killTweensOf(this.glow);
        this.scene.tweens.add({ targets: this.glow, alpha: 1, scale: 2, duration: 400, yoyo: true, repeat: 2, onComplete: () => this.glow?.setAlpha(0.6).setScale(1.3) });
      }
    } else {
      this.scene.tweens.add({ targets: this.bell, angle: { from: -18, to: 18 }, duration: 120, yoyo: true, repeat: 3, onComplete: () => this.bell.setAngle(0) });
    }
    if (this.triggered) return false;
    this.triggered = true;
    unhighlight(this.bell); // done: no longer calls for attention
    this.targets.forEach((t) => t.setActivated(true));
    return true;
  }
}
