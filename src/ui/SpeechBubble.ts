import Phaser from 'phaser';
import { FONT } from '../config/gameConfig';
import { lig } from './EndScreen';

/**
 * Comic speech bubble (white, dark outline, tail pointing down), centred on
 * (0, 0) with its tail tip at (0, height / 2 + 10). World-space: the caller
 * positions it above the speaker's head.
 */
export function speechBubble(scene: Phaser.Scene, text: string, fontSize = 15, wrap = 230): Phaser.GameObjects.Container {
  const t = scene.add.text(0, 0, lig(text), { fontFamily: FONT, fontSize: `${fontSize}px`, fontStyle: 'bold', color: '#2b2340', align: 'center', wordWrap: { width: wrap } }).setOrigin(0.5);
  const w = t.width + 20;
  const h = t.height + 12;
  const g = scene.add.graphics();
  g.fillStyle(0x2b2340, 1).fillRoundedRect(-w / 2 - 2, -h / 2 - 2, w + 4, h + 4, 8);
  g.fillStyle(0xffffff, 1).fillRoundedRect(-w / 2, -h / 2, w, h, 7);
  g.fillStyle(0x2b2340, 1).fillTriangle(-7, h / 2, 7, h / 2, 0, h / 2 + 10);
  g.fillStyle(0xffffff, 1).fillTriangle(-5, h / 2 - 1, 5, h / 2 - 1, 0, h / 2 + 7);
  const c = scene.add.container(0, 0, [g, t]);
  c.setData('text', t.text).setData('w', w).setData('h', h);
  return c;
}
