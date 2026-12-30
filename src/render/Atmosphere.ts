import Phaser from 'phaser';
import { FX, type Motes } from '../config/visuals';
import { FXT } from './textures';
import { wrap, type View } from './view';

/** A fixed number of pixels floating in the air: recycled from one side of the screen to the other. */
export class MoteField {
  private items: { img: Phaser.GameObjects.Image; front: boolean; x: number; y: number; f: number; seed: number; speed: number }[] = [];

  constructor(scene: Phaser.Scene, private def: Motes, depthBack: number, depthFront: number, private floor = Infinity) {
    const rnd = new Phaser.Math.RandomDataGenerator(['motes']);
    for (let i = 0; i < def.count; i++) {
      const front = i % 3 === 0;
      const size = rnd.between(def.size[0], def.size[1]) / 4;
      const img = scene.add
        .image(0, 0, def.blink ? FXT.spark : 'px')
        .setScrollFactor(0)
        .setScale(def.blink ? size * 1.5 : size)
        .setTint(rnd.pick(def.colors))
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(front ? depthFront : depthBack);
      // the ones in front slide faster than the level, the ones behind slower
      this.items.push({ img, front, x: rnd.between(0, 4000), y: rnd.between(0, 4000), f: front ? 1.15 : rnd.realInRange(0.45, 0.9), seed: rnd.realInRange(0, 6.28), speed: rnd.realInRange(0.6, 1.4) });
    }
  }

  setVisible(on: boolean): void {
    for (const m of this.items) m.img.setVisible(on);
  }

  update(view: View, t: number, dt: number): void {
    const { wind, rise, alpha, blink } = this.def;
    const W = view.w + 60;
    const H = view.h + 60;
    for (const m of this.items) {
      m.x += wind * m.speed * dt;
      m.y -= rise * m.speed * dt;
      const x = wrap(m.x + Math.sin(t * 0.7 * m.speed + m.seed) * 16 - view.x * m.f, W) - 30;
      const y = wrap(m.y + Math.cos(t * 0.9 * m.speed + m.seed * 2) * 11 - view.y * m.f, H) - 30;
      const a = blink ? Math.max(0, Math.sin(t * 1.3 * m.speed + m.seed)) ** 1.5 : 0.65 + 0.35 * Math.sin(t * 0.8 + m.seed);
      // (fades out just above the floor)
      const air = m.front ? Phaser.Math.Clamp((this.floor - view.y - y) / 40, 0, 1) : 1;
      m.img.setPosition(view.ox + x, view.oy + y).setAlpha(alpha * a * air);
    }
  }
}

interface Bank {
  obj: Phaser.GameObjects.TileSprite;
  f: number;
  drift: number;
  /** World y of its middle, when the camera is at the usual height. */
  y: number;
  fy: number;
  offset: number;
}

/** Banks of mist between two planes: they separate them and slide at their own speed. */
export class Mist {
  private banks: Bank[] = [];

  constructor(private scene: Phaser.Scene, private restY: number) {}

  add(o: { y: number; height: number; depth: number; f: number; drift: number; tint: number; alpha: number }): void {
    const obj = this.scene.add.tileSprite(0, 0, 64, 128, FXT.mist).setOrigin(0, 0.5).setScrollFactor(0).setDepth(o.depth).setTint(o.tint).setAlpha(o.alpha);
    obj.setScale(2, o.height / 128);
    this.banks.push({ obj, f: o.f, drift: o.drift, y: o.y, fy: Math.min(1, o.f + 0.25), offset: 0 });
  }

  setVisible(on: boolean): void {
    for (const b of this.banks) b.obj.setVisible(on);
  }

  update(view: View, dt: number): void {
    for (const b of this.banks) {
      b.offset += b.drift * dt;
      b.obj.setPosition(view.ox, view.oy + (b.y - this.restY) + (this.restY - view.y) * b.fy);
      b.obj.width = view.w / 2 + 2;
      b.obj.tilePositionX = (view.x * b.f + b.offset) / 2;
    }
  }
}

/** Scenery sliding at another speed than the level: far silhouettes, plants close to the eye. */
export class ParallaxRow {
  private items: { img: Phaser.GameObjects.Image; x: number; y: number; half: number }[] = [];

  /** `top` / `bottom`: hung on that edge of the screen instead of standing in the level. */
  constructor(private scene: Phaser.Scene, private f: number, private depth: number, private stick: 'level' | 'top' | 'bottom', private restY = 0) {}

  add(key: string, x: number, y: number, scale: number, o: { tint?: number; alpha?: number; flipX?: boolean; blend?: Phaser.BlendModes }): Phaser.GameObjects.Image | null {
    if (!this.scene.textures.exists(key)) return null;
    const img = this.scene.add
      .image(0, 0, key)
      .setOrigin(0.5, this.stick === 'top' ? 0 : 1)
      .setScrollFactor(0)
      .setScale(scale)
      .setFlipX(!!o.flipX)
      .setAlpha(o.alpha ?? 1)
      .setDepth(this.depth);
    if (o.tint !== undefined) img.setTint(o.tint);
    if (o.blend !== undefined) img.setBlendMode(o.blend);
    this.items.push({ img, x, y, half: img.displayWidth / 2 + 20 });
    return img;
  }

  update(view: View): void {
    const base = this.stick === 'top' ? 0 : this.stick === 'bottom' ? view.h : (this.restY - view.y) * Math.min(1, this.f + 0.2) - this.restY;
    for (const i of this.items) {
      const x = i.x - view.x * this.f;
      const on = x > -i.half && x < view.w + i.half;
      if (i.img.visible !== on) i.img.setVisible(on);
      if (on) i.img.setPosition(view.ox + x, view.oy + base + i.y);
    }
  }
}

/** Breeze in the vegetation. One sine per plant in view, nothing for the others. */
export class Breeze {
  private plants: { img: Phaser.GameObjects.Image; amp: number; busy: boolean; seed: number }[] = [];

  constructor(private scene: Phaser.Scene) {}

  /** `reacts`: the plant also bends when a character runs through it (its own animation goes first). */
  add(img: Phaser.GameObjects.Image, kind: keyof typeof FX.sway, reacts: boolean): void {
    this.plants.push({ img, amp: FX.sway[kind], busy: reacts, seed: img.x * 0.013 });
  }

  update(t: number): void {
    for (const p of this.plants) {
      if (!p.img.visible || (p.busy && this.scene.tweens.isTweening(p.img))) continue;
      // gusts cross the level from left to right
      const gust = 0.6 + 0.4 * Math.sin(t * 0.35 - p.seed * 0.6);
      p.img.setAngle(p.amp * gust * Math.sin(t * 1.25 - p.seed));
    }
  }
}
