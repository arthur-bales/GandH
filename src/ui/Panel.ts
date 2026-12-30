import Phaser from 'phaser';
import { FONT } from '../config/gameConfig';
import { lig } from './lig';
import { menuButtons, type MenuItem } from './MenuButton';

const INK = '#2b2340';

export type PanelButton = MenuItem;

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
  menuButtons(scene, c, buttons, W / 2, y + 22, 66, { width: 300, height: 48, fontSize: 22 });
  // slides in rather than popping up
  c.setAlpha(0).setY(14);
  scene.tweens.add({ targets: c, alpha: 1, y: 0, duration: 160, ease: 'Quad.easeOut' });
  return c;
}
