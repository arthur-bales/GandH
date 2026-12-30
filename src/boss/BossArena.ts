import Phaser from 'phaser';
import { ARENA, BOSS_ASSETS } from '../config/boss';
import { safeSides } from '../ui/safeArea';

export const BOSS_DEPTH = {
  room: -100,
  shadows: 5,
  boss: 20,
  harley: 25,
  effects: 50,
  bubbles: 60,
} as const;

/**
 * The living room: one fixed screen, no scrolling. The room picture fills the
 * height of the view (same zoom as the platformer levels) and is centred;
 * on screens wider than 16:9 the wallpaper and the floor carry on at both ends.
 * The couch is only scenery: the fighters stand in front of it on a flat floor
 * held by invisible walls.
 */
export class BossArena {
  /** World size seen by the camera. */
  readonly width: number;
  readonly height: number;
  /** Feet line of the fighters (world y). */
  readonly groundY: number;
  /** Invisible walls (world x of the fighters' centres... minus their half width). */
  readonly left: number;
  readonly right: number;
  /** Where the room picture sits in the world. */
  readonly roomLeft: number;
  readonly roomScale: number;

  constructor(private scene: Phaser.Scene, touch: boolean) {
    const M = BOSS_ASSETS.manifest;
    const cam = scene.cameras.main;
    const zoom = ARENA.zoom;
    this.width = scene.scale.width / zoom;
    this.height = scene.scale.height / zoom;
    cam.setZoom(zoom).centerOn(this.width / 2, this.height / 2);

    // --- the room, bottom-aligned, full height
    this.roomScale = this.height / M.room.h;
    const roomW = M.room.w * this.roomScale;
    this.roomLeft = (this.width - roomW) / 2;
    if (this.roomLeft > 0) {
      // wider screen: the walls and the floor carry on
      const side = (x: number, w: number) =>
        scene.add
          .tileSprite(x, 0, w / this.roomScale, M.side.h, BOSS_ASSETS.roomSide)
          .setOrigin(0, 0)
          .setScale(this.roomScale)
          .setDepth(BOSS_DEPTH.room);
      const lw = this.roomLeft + 2;
      side(-2, lw).tilePositionX = -lw / this.roomScale; // ends on the strip's right edge, against the picture
      // the strip is two wallpaper stripes wide: start in phase with the picture's right edge
      side(this.roomLeft + roomW - 1, this.roomLeft + 3).tilePositionX = M.room.w % (M.side.w / 2);
    }
    scene.add.image(this.roomLeft, 0, BOSS_ASSETS.room).setOrigin(0, 0).setScale(this.roomScale).setDepth(BOSS_DEPTH.room + 1);

    this.groundY = Math.round(M.room.h * ARENA.groundFraction * this.roomScale);

    // --- invisible walls: the room's ends (or the screen's), and on touch screens
    // the corners covered by the buttons (when the arena stays wide enough)
    let left = Math.max(0, this.roomLeft) + ARENA.wallMargin;
    let right = Math.min(this.width, this.roomLeft + roomW) - ARENA.wallMargin;
    if (touch) {
      const S = ARENA.touchSafe;
      const safe = safeSides(scene); // the buttons are moved away from the notch
      const tl = (S.left + safe.left) / zoom;
      const tr = this.width - (S.right + safe.right) / zoom;
      if (tr - tl >= S.minWidth / zoom) {
        left = Math.max(left, tl);
        right = Math.min(right, tr);
      }
    }
    this.left = Math.round(left);
    this.right = Math.round(right);
  }

  /** Creates the soft ground shadow used by the fighters. */
  shadow(width: number): Phaser.GameObjects.Ellipse {
    return this.scene.add.ellipse(
      this.centerX,
      this.groundY + 2,
      width,
      18,
      0x0b0812,
      0.28
    ).setDepth(BOSS_DEPTH.boss - 1);
  }

  /** Clamp a fighter's centre x so its body (half width `hw`) stays inside the walls. */
  clamp(x: number, hw: number): number {
    return Phaser.Math.Clamp(x, this.left + hw, this.right - hw);
  }

  get centerX(): number {
    return (this.left + this.right) / 2;
  }

  /** Middle of the couch's seat (world): the victory spot. */
  get couchSeat(): { x: number; y: number } {
    const c = BOSS_ASSETS.manifest.room.couch;
    return { x: this.roomLeft + ((c.left + c.right) / 2) * this.roomScale, y: c.seat * this.roomScale };
  }
}
