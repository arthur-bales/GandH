import Phaser from 'phaser';
import { FONT } from '../config/gameConfig';
import { lig } from './EndScreen';

const INK = '#2b2340';

export interface PanelButton {
  label: string;
  action: () => void;
  primary?: boolean;
}

/**
 * Framed cream panel in the middle of a dimmed screen: title, lines of text,
 * a column of buttons (pause menus, end and game-over screens of the HUDs).
 */
export function pixelPanel(scene: Phaser.Scene, title: string, lines: string[], buttons: PanelButton[]): Phaser.GameObjects.Container {
  const { width: W, height: H } = scene.scale;
  const c = scene.add.container(0, 0).setDepth(200);
  const dim = scene.add.rectangle(0, 0, W, H, 0x1a1428, 0.6).setOrigin(0).setInteractive();
  const box = scene.add.graphics();
  const bh = Math.min(H - 20, 150 + lines.length * 34 + buttons.length * 66);
  const bw = Math.min(W - 40, 560);
  box.fillStyle(0x1a1428, 1).fillRect(W / 2 - bw / 2 - 6, H / 2 - bh / 2 - 6, bw + 12, bh + 12);
  box.fillStyle(0xfff3c4, 1).fillRect(W / 2 - bw / 2, H / 2 - bh / 2, bw, bh);
  box.lineStyle(3, 0xc9a227, 1).strokeRect(W / 2 - bw / 2 + 6, H / 2 - bh / 2 + 6, bw - 12, bh - 12);
  c.add([dim, box]);
  let y = H / 2 - bh / 2 + 46;
  c.add(scene.add.text(W / 2, y, lig(title), { fontFamily: FONT, fontSize: '36px', fontStyle: 'bold', color: INK }).setOrigin(0.5));
  y += 50;
  for (const l of lines) {
    c.add(scene.add.text(W / 2, y, lig(l), { fontFamily: FONT, fontSize: '22px', color: INK }).setOrigin(0.5));
    y += 34;
  }
  y += 14;
  for (const b of buttons) {
    const btn = scene.add.container(W / 2, y + 22);
    const g = scene.add.graphics().fillStyle(0x1a1428, 1).fillRect(-154, -28, 308, 56).fillStyle(b.primary ? 0xffd166 : 0xffe9a8, 1).fillRect(-150, -24, 300, 48).fillStyle(0xffffff, 0.4).fillRect(-150, -24, 300, 7);
    const t = scene.add.text(0, 0, lig(b.label), { fontFamily: FONT, fontSize: '22px', fontStyle: 'bold', color: INK }).setOrigin(0.5);
    btn.add([g, t]).setSize(300, 48).setInteractive({ useHandCursor: true });
    btn.on('pointerdown', b.action);
    btn.on('pointerover', () => btn.setScale(1.04));
    btn.on('pointerout', () => btn.setScale(1));
    c.add(btn);
    y += 66;
  }
  return c;
}
