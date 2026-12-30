import Phaser from 'phaser';
import { HIGHLIGHT, highlight, unhighlight } from '../utils/highlight';
import { Sfx } from '../audio/Sfx';
import type { Fx } from '../utils/Fx';
import { DEPTH } from '../config/gameConfig';
import type { Activatable } from './types';

/**
 * Solid barrier that retracts upward when opened.
 * Opened for good by `setActivated(true)` (lever, bark…), or only while
 * `setHeld(true)` (pressure plate). It never closes onto a character: closing
 * waits until the doorway is free (`isOccupied`, set by the game scene).
 */
export class Gate implements Activatable {
  readonly id: string;
  activated = false;
  private held = false;
  private open = false;
  /** Opened at least once (hints). */
  everOpened = false;
  readonly sprite: Phaser.GameObjects.TileSprite | Phaser.GameObjects.Image;
  private baseScaleY = 1;
  readonly body: Phaser.Physics.Arcade.StaticBody;
  readonly rect: Phaser.Geom.Rectangle;
  /** Is something standing in the doorway? (closing then waits) */
  isOccupied: (r: Phaser.Geom.Rectangle) => boolean = () => false;
  /** Dust shaken off by the moving stone, given by the scene. */
  fx?: Fx;
  private closeRetry?: Phaser.Time.TimerEvent;

  constructor(private scene: Phaser.Scene, id: string, x: number, y: number, w: number, h: number, skin?: string, tile = false) {
    this.id = id;
    this.rect = new Phaser.Geom.Rectangle(x, y, w, h);
    if (skin && tile) {
      // stacked blocks: the skin keeps its proportions, repeated downward
      const src = scene.textures.get(skin).getSourceImage();
      const ts = scene.add.tileSprite(x, y, w, h, skin).setOrigin(0, 0).setDepth(DEPTH.objects);
      ts.setTileScale(w / src.width, w / src.width);
      ts.setTint(0xe8e4f0);
      this.sprite = ts;
    } else if (skin) {
      // a single illustrated door stretched over the gate rectangle
      this.sprite = scene.add.image(x, y, skin).setOrigin(0, 0).setDisplaySize(w, h).setDepth(DEPTH.objects);
    } else {
      const tex = w > 60 ? 'stone_door' : 'gate';
      this.sprite = scene.add.tileSprite(x, y, w, h, tex).setOrigin(0, 0).setDepth(DEPTH.objects);
    }
    this.baseScaleY = this.sprite.scaleY;
    if (skin && !tile) highlight(scene, this.sprite as Phaser.GameObjects.Image, HIGHLIGHT.magic, 2.5);
    scene.physics.add.existing(this.sprite, true);
    this.body = this.sprite.body as Phaser.Physics.Arcade.StaticBody;
  }

  /** Open (activated for good, or held by a plate). */
  get isOpen(): boolean {
    return this.open;
  }

  setActivated(on: boolean): void {
    if (on === this.activated) return;
    this.activated = on;
    this.refresh();
  }

  /** Momentary opening (pressure plate). */
  setHeld(on: boolean): void {
    if (on === this.held) return;
    this.held = on;
    this.refresh();
  }

  private refresh(): void {
    const want = this.activated || this.held;
    this.closeRetry?.remove();
    this.closeRetry = undefined;
    if (want === this.open) return;
    if (!want && this.isOccupied(this.rect)) {
      // never crush a character: try again a bit later
      this.closeRetry = this.scene.time.delayedCall(250, () => this.refresh());
      return;
    }
    this.open = want;
    this.scene.tweens.killTweensOf(this.sprite);
    if (this.scene.cameras.main.worldView.contains(this.rect.centerX, this.rect.centerY)) this.fx?.dust(this.rect.centerX, this.rect.bottom, 8);
    Sfx.play(this.scene, 'gate', { pitch: want ? 1 : 1.25, volume: this.rect.height > 100 ? 1 : 0.6 });
    if (want) {
      this.everOpened = true;
      this.body.enable = false;
      if (this.sprite instanceof Phaser.GameObjects.Image) unhighlight(this.sprite);
      this.scene.tweens.add({ targets: this.sprite, scaleY: this.baseScaleY * 0.06, alpha: 0.3, duration: 700, ease: 'Cubic.easeInOut' });
      this.scene.cameras.main.shake(180, 0.003);
    } else {
      this.body.enable = true;
      this.scene.tweens.add({ targets: this.sprite, scaleY: this.baseScaleY, alpha: 1, duration: 420, ease: 'Bounce.easeOut' });
    }
  }
}
