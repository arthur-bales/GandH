import Phaser from 'phaser';
import { FONT } from '../config/gameConfig';
import { lig } from './EndScreen';

/** Big framed notification that pops in the upper middle of the screen, then fades. */
export class Toast {
  private text: Phaser.GameObjects.Text;
  private box: Phaser.GameObjects.Graphics;
  private card: Phaser.GameObjects.Container;

  constructor(private scene: Phaser.Scene, private y = 170) {
    this.text = scene.add.text(0, 0, '', { fontFamily: FONT, fontSize: '34px', fontStyle: 'bold', color: '#ffe066', stroke: '#2b2340', strokeThickness: 6, align: 'center' }).setOrigin(0.5);
    this.box = scene.add.graphics();
    this.card = scene.add.container(scene.scale.width / 2, y, [this.box, this.text]).setAlpha(0).setDepth(160);
  }

  show(text: string, hold = 2000): void {
    const s = this.scene;
    s.tweens.killTweensOf(this.card);
    this.text.setText(lig(text));
    const w = this.text.width + 56;
    const h = this.text.height + 26;
    this.box.clear().fillStyle(0x1a1428, 0.92).fillRect(-w / 2, -h / 2, w, h);
    this.box.lineStyle(4, 0xffd166, 1).strokeRect(-w / 2 + 3, -h / 2 + 3, w - 6, h - 6);
    this.card.setAlpha(1).setY(this.y).setScale(0.6);
    s.tweens.add({ targets: this.card, scale: 1, duration: 260, ease: 'Back.easeOut' });
    s.tweens.add({ targets: this.card, alpha: 0, y: this.y - 15, delay: hold, duration: 500 });
  }
}
