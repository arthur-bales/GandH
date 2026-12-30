import Phaser from 'phaser';
import { BOSS_ASSETS } from '../config/boss';
import { FONT } from '../config/gameConfig';

/**
 * Boss health bar (top of the screen): portrait, name, one segment per health
 * point. A hit flashes the bar, then the red part drains smoothly while a pale
 * "lost" trail follows it.
 */
export class BossHealthBar {
  private c: Phaser.GameObjects.Container;
  private fill: Phaser.GameObjects.Graphics;
  private name: Phaser.GameObjects.Text;
  private w: number;
  private shown = 0;
  private trail = 0;
  private max = 1;
  hp = 0;

  constructor(private scene: Phaser.Scene, private x: number, y: number, width: number) {
    this.w = width;
    const h = 22;
    const bg = scene.add.graphics();
    // plate
    bg.fillStyle(0x1a1428, 0.88).fillRoundedRect(-width / 2 - 70, -30, width + 92, 66, 14);
    bg.lineStyle(3, 0xffd166, 1).strokeRoundedRect(-width / 2 - 68, -28, width + 88, 62, 12);
    // bar frame
    bg.fillStyle(0x0d0a14, 1).fillRect(-width / 2 - 3, 4 - 3, width + 6, h + 6);
    this.fill = scene.add.graphics();
    this.name = scene.add
      .text(-width / 2, -12, '', { fontFamily: FONT, fontSize: '20px', fontStyle: 'bold', color: '#ffd166', stroke: '#2b2340', strokeThickness: 4 })
      .setOrigin(0, 0.5);
    const parts: Phaser.GameObjects.GameObject[] = [bg, this.fill, this.name];
    // portrait: the head of the idle frame, in a round frame
    if (scene.textures.exists(BOSS_ASSETS.chihuahua)) {
      const M = BOSS_ASSETS.manifest.chihuahua;
      const ring = scene.add.graphics().fillStyle(0xe63946, 0.35).fillCircle(-width / 2 - 38, 3, 26).lineStyle(3, 0xffd166, 1).strokeCircle(-width / 2 - 38, 3, 26);
      const head = scene.add.image(-width / 2 - 38, 3, BOSS_ASSETS.chihuahua, M.animations.idle.start).setScale(0.42);
      head.setCrop(M.frameWidth * 0.45, M.frameHeight * 0.02, M.frameWidth * 0.5, M.frameHeight * 0.55);
      head.setOrigin(0.68, 0.3);
      parts.splice(1, 0, ring, head);
    }
    this.c = scene.add.container(x, y, parts).setDepth(95).setVisible(false);
  }

  show(name: string, hp: number, max: number): void {
    this.max = Math.max(1, max);
    this.hp = hp;
    this.name.setText(name);
    this.c.setVisible(true).setAlpha(0).setY(this.c.y - 30);
    this.scene.tweens.add({ targets: this.c, alpha: 1, y: this.c.y + 30, duration: 380, ease: 'Back.easeOut' });
    // fills up
    this.shown = 0;
    this.trail = 0;
    this.scene.tweens.add({ targets: this, shown: hp, trail: hp, duration: 900, delay: 250, ease: 'Cubic.easeOut', onUpdate: () => this.draw() });
  }

  get visible(): boolean {
    return this.c.visible;
  }

  set(hp: number): void {
    this.hp = Math.max(0, hp);
    this.scene.tweens.killTweensOf(this);
    this.shown = this.hp;
    this.draw(true);
    this.scene.tweens.add({ targets: this.c, x: { from: this.x - 6, to: this.x }, duration: 220, ease: 'Bounce.easeOut' });
    this.scene.time.delayedCall(90, () => this.draw());
    this.scene.tweens.add({ targets: this, trail: this.hp, delay: 350, duration: 500, ease: 'Cubic.easeIn', onUpdate: () => this.draw() });
  }

  private draw(flash = false): void {
    const g = this.fill;
    const w = this.w;
    const h = 22;
    const y = 4;
    const x0 = -w / 2;
    g.clear();
    const per = w / this.max;
    // lost part (pale trail)
    g.fillStyle(0xfff3c4, 0.85).fillRect(x0, y, per * this.trail, h);
    // remaining health
    g.fillStyle(flash ? 0xffffff : 0xe63946, 1).fillRect(x0, y, per * this.shown, h);
    if (!flash) g.fillStyle(0xff8a95, 0.9).fillRect(x0, y + 2, per * this.shown, 4);
    // segments
    g.fillStyle(0x0d0a14, 1);
    for (let i = 1; i < this.max; i++) g.fillRect(x0 + per * i - 1, y, 2, h);
  }
}
