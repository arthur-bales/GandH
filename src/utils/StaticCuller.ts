import Phaser from 'phaser';

type Static = Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Visible & Phaser.GameObjects.Components.GetBounds;

interface Entry {
  obj: Static;
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/**
 * Hides the static decor (terrain tiles, trees, islands…) that is outside the
 * camera view. A forest level holds more than a thousand of these images and
 * Phaser draws every visible object each frame, on screen or not: skipping the
 * off-screen ones saves most of the per-frame rendering work on phones.
 * Only for objects that never move and whose visibility nothing else controls.
 */
export class StaticCuller {
  private entries: Entry[] = [];
  private lastX = NaN;
  private lastY = NaN;
  private lastW = NaN;

  /** `margin`: extra world px around the view (camera lag, swaying decor). */
  constructor(private margin = 160) {}

  add(obj: Static): void {
    const b = obj.getBounds();
    this.entries.push({ obj, left: b.left, right: b.right, top: b.top, bottom: b.bottom });
  }

  get size(): number {
    return this.entries.length;
  }

  update(cam: Phaser.Cameras.Scene2D.Camera): void {
    const v = cam.worldView;
    // nothing to do while the camera stays put (to a few px)
    if (Math.abs(v.x - this.lastX) < 8 && Math.abs(v.y - this.lastY) < 8 && v.width === this.lastW) return;
    this.lastX = v.x;
    this.lastY = v.y;
    this.lastW = v.width;
    const m = this.margin;
    const l = v.x - m;
    const r = v.right + m;
    const t = v.y - m;
    const b = v.bottom + m;
    for (const e of this.entries) {
      const on = e.right >= l && e.left <= r && e.bottom >= t && e.top <= b;
      if (e.obj.visible !== on) e.obj.setVisible(on);
    }
  }
}
