import Phaser from 'phaser';
import { HIGHLIGHT, highlight, unhighlight } from '../utils/highlight';
import { DEPTH, FONT } from '../config/gameConfig';
import { bus, EV } from '../core/events';
import { Sfx } from '../audio/Sfx';
import { lig } from '../ui/lig';
import type { Fx } from '../utils/Fx';

/** Damaging zone (thorns, wolf traps…). */
export class Hazard {
  readonly zone: Phaser.GameObjects.Zone;
  private traps: { img: Phaser.GameObjects.Image; openKey: string; scale: number }[] = [];
  private closedKey?: string;
  private snapping = false;

  constructor(private scene: Phaser.Scene, x: number, y: number, w: number, h: number, skin?: string) {
    if (skin) {
      // wolf traps: ~100 px wide to look at, but a narrower hitbox (the zone below) so they stay easy to jump over
      const closed = skin.replace('_open', '_closed');
      if (closed !== skin && scene.textures.exists(closed)) this.closedKey = closed;
      const n = Math.max(1, Math.round(w / 100));
      for (let i = 0; i < n; i++) {
        const px = x + (w / n) * (i + 0.5);
        const img = scene.add.image(px, y + h + 3, skin).setOrigin(0.5, 1).setDepth(DEPTH.objects);
        const scale = Math.min(1, 100 / img.width);
        img.setScale(scale).setFlipX(i % 2 === 1);
        highlight(scene, img, HIGHLIGHT.danger, 3.5);
        this.traps.push({ img, openKey: skin, scale });
      }
    } else {
      scene.add.tileSprite(x, y + h, w, 34, 'thorns').setOrigin(0, 1).setDepth(DEPTH.objects);
    }
    this.zone = scene.add.zone(x + w / 2, y + h / 2 + 6, w - 10, h - 6);
    scene.physics.add.existing(this.zone, true);
  }

  /** Visual feedback when the trap hurts: the jaws slam shut, then it re-arms. */
  snap(): void {
    if (!this.closedKey || this.snapping) return;
    this.snapping = true;
    Sfx.play(this.scene, 'snap');
    for (const t of this.traps) {
      unhighlight(t.img);
      t.img.setTexture(this.closedKey);
      this.scene.tweens.add({ targets: t.img, scaleX: { from: t.scale * 1.5, to: t.scale }, scaleY: { from: t.scale * 0.6, to: t.scale }, duration: 160, ease: 'Back.easeOut' });
    }
    this.scene.cameras.main.shake(120, 0.004);
    this.scene.time.delayedCall(900, () => {
      for (const t of this.traps) {
        t.img.setTexture(t.openKey).setScale(t.scale);
        highlight(this.scene, t.img, HIGHLIGHT.danger, 3.5);
      }
      this.snapping = false;
    });
  }
}

/** The lamp of the lantern sprites: place from the foot (fraction of the picture), colour of the flame. */
const LANTERNS: Record<string, { x: number; y: number; color: number }> = {
  forest_lantern_green: { x: -0.09, y: 0.44, color: 0xe6f070 },
  forest_lantern_post: { x: 0.25, y: 0.37, color: 0xffb45a },
};

/** Respawn point, activated on touch. */
export class Checkpoint {
  readonly zone: Phaser.GameObjects.Zone;
  private flag: Phaser.GameObjects.Image;
  private glow?: Phaser.GameObjects.Image;
  reached = false;
  /** The flame, for the lighting. */
  readonly lamp?: { x: number; y: number; color: number };
  /** Given by the scene. */
  fx?: Fx;
  constructor(private scene: Phaser.Scene, readonly x: number, readonly y: number, private skin?: string) {
    if (skin) {
      // lantern: dim until reached, then lit with a soft halo
      this.flag = scene.add.image(x, y + 4, skin).setOrigin(0.5, 1).setDepth(DEPTH.objects - 1).setTint(0x6d6a80);
      highlight(scene, this.flag, HIGHLIGHT.checkpoint, 3);
      const l = LANTERNS[skin] ?? { x: 0, y: 0.42, color: 0xffd27a };
      this.lamp = { x: x + l.x * this.flag.width, y: y + 4 - l.y * this.flag.height, color: l.color };
      this.glow = scene.add.image(this.lamp.x, this.lamp.y, 'soft_glow').setTint(l.color).setAlpha(0).setScale(1.1).setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.objects);
    } else {
      this.flag = scene.add.image(x, y, 'checkpoint_off').setOrigin(0.15, 1).setDepth(DEPTH.objects - 1);
    }
    this.zone = scene.add.zone(x, y - 60, 60, 120);
    scene.physics.add.existing(this.zone, true);
  }
  activate(): void {
    if (this.reached) return;
    this.reached = true;
    Sfx.play(this.scene, 'checkpoint');
    this.fx?.sparkle(this.x, this.y - this.flag.displayHeight * 0.55, 12);
    if (this.skin) {
      this.scene.tweens.add({ targets: this.flag, scaleY: { from: 0.86, to: 1 }, scaleX: { from: 1.1, to: 1 }, duration: 420, ease: 'Back.easeOut' });
      this.flag.clearTint();
      this.glow?.setAlpha(0.24);
      if (this.glow) this.scene.tweens.add({ targets: this.glow, alpha: 0.14, scale: 1.35, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      return;
    }
    this.flag.setTexture('checkpoint_on');
    this.scene.tweens.add({ targets: this.flag, scaleY: { from: 0.7, to: 1 }, duration: 300, ease: 'Back.easeOut' });
  }
}

/** Level exit: both characters must stand inside. */
export class Goal {
  readonly rect: Phaser.Geom.Rectangle;
  constructor(scene: Phaser.Scene, x: number, y: number, w: number, h: number, hidden = false) {
    this.rect = new Phaser.Geom.Rectangle(x, y, w, h);
    if (hidden) return;
    scene.add.image(x + w - 70, y + h, 'goal_flag').setOrigin(0, 1).setDepth(DEPTH.objects - 1);
    const g = scene.add.graphics().setDepth(DEPTH.objects - 2);
    g.fillStyle(0xffd166, 0.18).fillRoundedRect(x, y, w, h, 16);
    g.lineStyle(3, 0xffd166, 0.6).strokeRoundedRect(x, y, w, h, 16);
    scene.add
      .text(x + w / 2 - 30, y + 20, 'ARRIVÉE', { fontFamily: FONT, fontSize: '20px', fontStyle: 'bold', color: '#ffffff', stroke: '#ef476f', strokeThickness: 5 })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.objects);
  }
}

/** Tutorial sign: text bubble shown when the active character is near. */
export class Sign {
  private bubble: Phaser.GameObjects.Container;
  private visible = false;
  constructor(private scene: Phaser.Scene, readonly x: number, readonly y: number, text: string, skin?: string) {
    const board = scene.add.image(x, y + 4, skin ?? 'sign').setOrigin(0.5, 1).setDepth(DEPTH.objects - 1);
    if (skin) board.setScale(0.8);
    highlight(scene, board, HIGHLIGHT.info, 2, false);
    const t = scene.add.text(0, 0, lig(text), { fontFamily: FONT, fontSize: '24px', color: '#2b2340', align: 'center', lineSpacing: 6 }).setOrigin(0.5);
    const bg = scene.add.graphics();
    const w = t.width + 40;
    const h = t.height + 28;
    // pixel-style parchment: square corners, thick dark border, golden inner line, small tail
    bg.fillStyle(0x2b2340, 1).fillRect(-w / 2 - 5, -h / 2 - 5, w + 10, h + 10);
    bg.fillStyle(0xfff3c4, 1).fillRect(-w / 2, -h / 2, w, h);
    bg.lineStyle(2, 0xc9a227, 1).strokeRect(-w / 2 + 5, -h / 2 + 5, w - 10, h - 10);
    bg.fillStyle(0x2b2340, 1).fillTriangle(-14, h / 2 + 4, 14, h / 2 + 4, 0, h / 2 + 22);
    bg.fillStyle(0xfff3c4, 1).fillTriangle(-8, h / 2 - 1, 8, h / 2 - 1, 0, h / 2 + 12);
    const bx = Math.max(x, w / 2 + 12);
    this.bubble = scene.add.container(bx, y - 190 - h / 2, [bg, t]).setDepth(DEPTH.prompts).setAlpha(0);
  }
  update(px: number, py: number): void {
    const near = Math.abs(px - this.x) < 160 && Math.abs(py - this.y) < 200;
    if (near === this.visible) return;
    this.visible = near;
    this.scene.tweens.killTweensOf(this.bubble);
    this.scene.tweens.add({ targets: this.bubble, alpha: near ? 1 : 0, duration: 200 });
  }
}

/** Visual for a narrow tunnel opening (collision comes from surrounding walls). */
export function drawTunnel(scene: Phaser.Scene, x: number, y: number, w: number, h: number, style: 'stone' | 'burrow' = 'stone'): void {
  if (style === 'burrow') {
    // dark burrow dug under the cliff, with a lighter floor and rounded mouths
    const g = scene.add.graphics().setDepth(DEPTH.platforms + 2);
    g.fillStyle(0x1d130c, 1).fillRect(x, y - 6, w, h + 6);
    g.fillStyle(0x2e2015, 1).fillRect(x, y + h - 12, w, 12);
    g.fillStyle(0x140d08, 0.6).fillRect(x, y - 6, w, 14);
    const fg = scene.add.graphics().setDepth(DEPTH.foreground);
    for (const ex of [x, x + w]) {
      fg.fillStyle(0x3a2617, 1).fillEllipse(ex, y + 2, 46, 30);
      fg.fillStyle(0x5a3b22, 1).fillEllipse(ex, y - 2, 34, 18);
    }
    return;
  }
  const g = scene.add.graphics().setDepth(DEPTH.platforms - 1);
  g.fillStyle(0x2b1d12, 1).fillRect(x, y, w, h);
  g.fillStyle(0x3d2a1b, 1).fillRect(x, y + h - 10, w, 10);
  const fg = scene.add.graphics().setDepth(DEPTH.foreground);
  fg.fillStyle(0x6d6875, 1).fillRoundedRect(x - 14, y - 16, 28, h + 16, 8).fillRoundedRect(x + w - 14, y - 16, 28, h + 16, 8);
  fg.fillStyle(0x8e8a96, 1).fillRect(x - 10, y - 12, 20, 6).fillRect(x + w - 10, y - 12, 20, 6);
}

/**
 * Stone slab: holds its gates open while something heavy stands on it
 * (Georges or a pushed block). Harley is too light.
 */
export class PressurePlate {
  readonly rect: Phaser.Geom.Rectangle;
  pressed = false;
  private slab: Phaser.GameObjects.Image;
  private rune: Phaser.GameObjects.Image;
  private lightWarned = false;

  constructor(private scene: Phaser.Scene, readonly x: number, readonly y: number, private targets: { setHeld(on: boolean): void }[]) {
    this.slab = scene.add.image(x, y + 4, 'pressure_plate').setOrigin(0.5, 1).setDepth(DEPTH.objects);
    highlight(scene, this.slab, HIGHLIGHT.action, 3);
    this.rune = scene.add.image(x, y - 6, 'soft_glow').setTint(0x6fe7ff).setBlendMode(Phaser.BlendModes.ADD).setScale(0.55, 0.25).setAlpha(0).setDepth(DEPTH.objects + 1);
    this.rect = new Phaser.Geom.Rectangle(x - 46, y - 40, 92, 44);
  }

  /** `heavy`: something heavy stands on it; `light`: only something too light (the dog). */
  update(heavy: boolean, light: boolean): void {
    if (light && !heavy && !this.pressed && !this.lightWarned) {
      this.lightWarned = true;
      bus.emit(EV.toast, 'Harley est trop léger !');
    }
    if (!light) this.lightWarned = false;
    if (heavy === this.pressed) return;
    this.pressed = heavy;
    this.scene.tweens.killTweensOf([this.slab, this.rune]);
    this.scene.tweens.add({ targets: this.slab, y: this.y + 4 + (heavy ? 7 : 0), duration: 120, ease: 'Quad.easeOut' });
    this.scene.tweens.add({ targets: this.rune, alpha: heavy ? 0.9 : 0, duration: 200 });
    if (heavy) this.scene.cameras.main.shake(90, 0.002);
    Sfx.play(this.scene, 'thud', { pitch: heavy ? 0.7 : 0.9, volume: heavy ? 0.9 : 0.5 });
    this.targets.forEach((t) => t.setHeld(heavy));
  }
}

/** Short contextual tutorial bubble, without a board (see LevelObjectDef 'hint'). */
export class Hint {
  private bubble: Phaser.GameObjects.Container;
  private shown = false;
  private fade?: Phaser.Tweens.Tween;
  done = false;
  /** False while its `after` condition is not met yet. */
  armed = true;

  constructor(private scene: Phaser.Scene, readonly x: number, readonly y: number, text: string, readonly forId?: string, readonly range = 260) {
    const t = scene.add.text(0, 0, lig(text), { fontFamily: FONT, fontSize: '22px', color: '#2b2340', align: 'center', lineSpacing: 4 }).setOrigin(0.5);
    const w = t.width + 32;
    const h = t.height + 20;
    const bg = scene.add.graphics();
    bg.fillStyle(0x2b2340, 1).fillRect(-w / 2 - 4, -h / 2 - 4, w + 8, h + 8);
    bg.fillStyle(0xfff3c4, 1).fillRect(-w / 2, -h / 2, w, h);
    bg.lineStyle(2, 0xc9a227, 1).strokeRect(-w / 2 + 4, -h / 2 + 4, w - 8, h - 8);
    bg.fillStyle(0x2b2340, 1).fillTriangle(-10, h / 2 + 3, 10, h / 2 + 3, 0, h / 2 + 16);
    bg.fillStyle(0xfff3c4, 1).fillTriangle(-5, h / 2 - 1, 5, h / 2 - 1, 0, h / 2 + 8);
    this.bubble = scene.add.container(x, y - h / 2 - 16, [bg, t]).setDepth(DEPTH.prompts).setAlpha(0).setScale(0.9);
    scene.tweens.add({ targets: this.bubble, y: this.bubble.y - 6, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  get visible(): boolean {
    return this.shown;
  }

  update(activeId: string, ax: number, ay: number, enabled = true): void {
    const near = enabled && this.armed && !this.done && (!this.forId || this.forId === activeId) && Math.abs(ax - this.x) < this.range && Math.abs(ay - this.y) < 420;
    if (near === this.shown) return;
    this.shown = near;
    this.fade?.stop(); // turning back at the edge: the slower fade-out would win and hide a shown bubble
    this.fade = this.scene.tweens.add({ targets: this.bubble, alpha: near ? 1 : 0, scale: near ? 1 : 0.9, duration: near ? 220 : 300, ease: near ? 'Back.easeOut' : 'Quad.easeIn' });
  }
}
