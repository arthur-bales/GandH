import Phaser from 'phaser';
import { FX } from '../config/visuals';
import type { LightMap } from './LightMap';
import { FXT } from './textures';
import type { View } from './view';

/** Something a shadow can fall on (a rectangle, or an Arcade body as is). */
export interface Support {
  readonly left: number;
  readonly right: number;
  readonly top: number;
}

type Drawn = Phaser.GameObjects.GameObject & { x: number; alpha: number; visible: boolean };

interface Caster {
  obj: Drawn;
  width: number;
  strength: number;
  /** World y of the lowest point of the object. */
  feet: () => number;
  img: Phaser.GameObjects.Image;
}

/**
 * Shadows of everything that moves. Each one stays on the ground below its owner:
 * smaller and fainter as it rises, back to full size when it lands, cut at the edge of
 * a platform, and pushed away by the lamps nearby.
 */
export class Shadows {
  private casters: Caster[] = [];
  readonly supports: Support[] = [];

  /**
   * `ground`: height of the ground at x, for the levels without platforms.
   * `depth` is just above the ground, `raised` just above a moving support.
   */
  constructor(
    private scene: Phaser.Scene,
    private depth: number,
    private map: LightMap | null,
    private ground?: (x: number) => number,
    private moving?: { supports: Support[]; depth: number },
  ) {}

  add(obj: Drawn, width: number, feet: () => number, strength = 1): void {
    const img = this.scene.add.image(0, 0, FXT.shadow).setTint(FX.shadow.color).setDepth(this.depth).setVisible(false);
    this.casters.push({ obj, width, feet, strength, img });
  }

  private below(x: number, y: number, list: Support[], best: Support | null): Support | null {
    for (const s of list) {
      if (x < s.left || x > s.right || s.top < y - 10) continue;
      if (!best || s.top < best.top) best = s;
    }
    return best;
  }

  update(view: View): void {
    const S = FX.shadow;
    for (let i = this.casters.length - 1; i >= 0; i--) {
      const c = this.casters[i];
      const { obj, img } = c;
      if (!obj.scene) {
        img.destroy();
        this.casters.splice(i, 1);
        continue;
      }
      const x = obj.x;
      const half = c.width * 0.7;
      let on = obj.visible && obj.alpha > 0.02 && x > view.x - half && x < view.x + view.w + half;
      let top = 0;
      let support: Support | null = null;
      const feet = on ? c.feet() : 0;
      if (on && this.ground) top = this.ground(x);
      else if (on) {
        support = this.below(x, feet, this.supports, null);
        const m = this.moving ? this.below(x, feet, this.moving.supports, support) : support;
        if (!m) on = false;
        else {
          top = m.top;
          img.setDepth(m !== support ? this.moving!.depth : this.depth);
          support = m;
        }
      }
      const up = Math.max(0, top - feet) / S.maxHeight;
      if (!on || up >= 1) {
        img.setVisible(false);
        continue;
      }
      const side = this.map ? this.map.sideOf(x, top - 30) : 0;
      const w = c.width * 1.25 * Phaser.Math.Linear(1, S.minScale, Math.sqrt(up)) * (1 + 0.45 * Math.abs(side));
      const sx = x - side * S.lightPush * 2;
      img
        .setVisible(true)
        .setPosition(sx, top + 3)
        .setDisplaySize(w, Math.max(9, w * 0.19))
        .setAlpha(S.alpha * c.strength * obj.alpha * (1 - up) ** 1.3 * (1 + 0.3 * Math.abs(side)));
      if (support) this.cut(img, sx, w, support);
    }
  }

  /** Nothing to fall on past the edge of the platform. */
  private cut(img: Phaser.GameObjects.Image, x: number, w: number, s: Support): void {
    const l = Math.max(0, s.left - (x - w / 2)) / w;
    const r = Math.max(0, x + w / 2 - s.right) / w;
    if (l <= 0 && r <= 0) {
      if (img.isCropped) img.setCrop();
      return;
    }
    const W = img.frame.realWidth;
    img.setCrop(l * W, 0, Math.max(0, 1 - l - r) * W, img.frame.realHeight);
  }
}
