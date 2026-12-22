import Phaser from 'phaser';
import { HIGHLIGHT, highlight } from '../utils/highlight';
import { DEPTH } from '../config/gameConfig';

/** Heavy crate: solid for everyone, can only be pushed by characters with `pushCrates`. */
export class Crate extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.Body;

  /** `skin`: illustrated block (e.g. a mossy stone) drawn at `size` px high, keeping its proportions. `stopX`: its right side cannot be pushed past this x. */
  constructor(scene: Phaser.Scene, x: number, y: number, size = 80, skin?: string, private stopX = Infinity) {
    super(scene, x + size / 2, y + size / 2, skin ?? 'crate');
    highlight(scene, this, HIGHLIGHT.action, 3);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    if (skin) {
      const s = size / this.height;
      this.setScale(s);
      // hitbox: the block without its soft outline, standing on its bottom
      const bw = this.width * 0.9;
      const bh = this.height * 0.94;
      this.body.setSize(bw, bh);
      this.body.setOffset((this.width - bw) / 2, this.height - bh);
    } else {
      this.setDisplaySize(size, size);
      this.body.setSize(80, 80);
    }
    this.body.setGravityY(1800);
    this.body.setMaxVelocity(400, 900);
    this.body.setDragX(2400);
    this.body.pushable = false;
    this.body.setCollideWorldBounds(true);
    this.setDepth(DEPTH.objects);
  }

  private pushDir = 0;
  private pushSpeed = 0;
  private pushTime = 0;
  private static readonly DRAG = 2400;
  /** How long a single push contact keeps the crate moving (smooths contact jitter). */
  private static readonly PUSH_HOLD = 0.12;

  /** Called while a pusher is in contact and moving into the crate. */
  push(dir: number, speed: number): void {
    // ground state from the end of the previous step: during a physics step the
    // crate's own ground collision may not have been resolved yet.
    if (!this.grounded) return;
    this.pushDir = dir;
    this.pushSpeed = speed;
    this.pushTime = Crate.PUSH_HOLD;
  }

  private grounded = false;

  step(dt: number): void {
    this.grounded = this.body.blocked.down || this.body.touching.down;
    if (this.pushTime > 0) {
      this.pushTime -= dt;
      this.body.setDragX(0);
      const blocked = this.pushDir > 0 ? this.body.blocked.right || this.body.right >= this.stopX : this.body.blocked.left;
      this.body.setVelocityX(blocked ? 0 : this.pushDir * this.pushSpeed);
    } else {
      this.body.setDragX(Crate.DRAG);
    }
  }
}
