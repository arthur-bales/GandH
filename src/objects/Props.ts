import Phaser from 'phaser';
import { DEPTH } from '../config/gameConfig';

/** Damaging zone (thorns…). */
export class Hazard {
  readonly zone: Phaser.GameObjects.Zone;
  constructor(scene: Phaser.Scene, x: number, y: number, w: number, h: number, skin?: string) {
    if (skin) {
      // a row of biting plants, each snapping on its own rhythm
      const n = Math.max(1, Math.round(w / 64));
      for (let i = 0; i < n; i++) {
        const px = x + (w / n) * (i + 0.5);
        const img = scene.add.image(px, y + h + 4, skin).setOrigin(0.5, 1).setDepth(DEPTH.objects);
        const sc = Math.min(1, (w / n + 16) / img.width) * 0.95;
        img.setScale(sc).setFlipX(i % 2 === 1);
        scene.tweens.add({ targets: img, scaleY: sc * 0.86, scaleX: sc * 1.06, duration: 420 + i * 70, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: i * 130 });
      }
    } else {
      scene.add.tileSprite(x, y + h, w, 34, 'thorns').setOrigin(0, 1).setDepth(DEPTH.objects);
    }
    this.zone = scene.add.zone(x + w / 2, y + h / 2 + 6, w - 10, h - 6);
    scene.physics.add.existing(this.zone, true);
  }
}

/** Respawn point, activated on touch. */
export class Checkpoint {
  readonly zone: Phaser.GameObjects.Zone;
  private flag: Phaser.GameObjects.Image;
  private glow?: Phaser.GameObjects.Image;
  reached = false;
  constructor(private scene: Phaser.Scene, readonly x: number, readonly y: number, private skin?: string) {
    if (skin) {
      // lantern: dim until reached, then lit with a soft halo
      this.flag = scene.add.image(x, y + 4, skin).setOrigin(0.5, 1).setDepth(DEPTH.objects - 1).setTint(0x6d6a80);
      this.glow = scene.add.image(x + 8, y - this.flag.height * 0.42, 'soft_glow').setTint(0xffd27a).setAlpha(0).setScale(1.1).setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.objects);
    } else {
      this.flag = scene.add.image(x, y, 'checkpoint_off').setOrigin(0.15, 1).setDepth(DEPTH.objects - 1);
    }
    this.zone = scene.add.zone(x, y - 60, 60, 120);
    scene.physics.add.existing(this.zone, true);
  }
  activate(): void {
    if (this.reached) return;
    this.reached = true;
    if (this.skin) {
      this.flag.clearTint();
      this.glow?.setAlpha(0.8);
      if (this.glow) this.scene.tweens.add({ targets: this.glow, alpha: 0.5, scale: 1.35, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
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
      .text(x + w / 2 - 30, y + 20, 'ARRIVÉE', { fontFamily: 'system-ui, sans-serif', fontSize: '20px', fontStyle: 'bold', color: '#ffffff', stroke: '#ef476f', strokeThickness: 5 })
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
    const t = scene.add.text(0, 0, text, { fontFamily: 'system-ui, sans-serif', fontSize: '15px', color: '#2b2340', align: 'center', lineSpacing: 4 }).setOrigin(0.5);
    const bg = scene.add.graphics();
    const w = t.width + 24;
    const h = t.height + 16;
    bg.fillStyle(0xffffff, 0.95).fillRoundedRect(-w / 2, -h / 2, w, h, 10);
    bg.lineStyle(2, 0x2b2340, 0.8).strokeRoundedRect(-w / 2, -h / 2, w, h, 10);
    const bx = Math.max(x, w / 2 + 12);
    this.bubble = scene.add.container(bx, y - 165 - h / 2, [bg, t]).setDepth(DEPTH.prompts).setAlpha(0);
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
