import Phaser from 'phaser';
import { FONT } from '../config/gameConfig';
import { lig } from './lig';
import { menuButtons, type MenuItem } from './MenuButton';

/** Where the stats and buttons go on the picture (fractions of the picture). */
export interface EndScreenLayout {
  /** Centre x of the column. */
  x: number;
  /** Centre y of the stats box. */
  y: number;
  /** Centre y of the first button (default: stats + 0.15). */
  buttonsY?: number;
}

export const DEFAULT_END_LAYOUT: EndScreenLayout = { x: 0.28, y: 0.4, buttonsY: 0.55 };

/**
 * Illustrated end-of-level screen, shared by the platformer and driving HUDs:
 * the picture fits the screen (its sides are filled with a darkened copy), a
 * stats box and a column of buttons are placed on a calm area of the picture.
 */
export function illustratedEndScreen(
  scene: Phaser.Scene,
  image: string,
  stats: string[],
  buttons: MenuItem[],
  layout: EndScreenLayout = DEFAULT_END_LAYOUT,
): Phaser.GameObjects.Container {
  const { width: W, height: H } = scene.scale;
  const c = scene.add.container(0, 0).setDepth(200).setAlpha(0);
  const tex = scene.textures.get(image).getSourceImage() as HTMLImageElement;
  const fill = scene.add.image(W / 2, H / 2, image).setTint(0x4a4a5c);
  fill.setScale(Math.max(W / tex.width, H / tex.height));
  const sc = Math.min(W / tex.width, H / tex.height);
  const pic = scene.add.image(W / 2, H / 2, image).setScale(sc);
  const picW = tex.width * sc;
  const picH = tex.height * sc;
  const left = W / 2 - picW / 2;
  const top = H / 2 - picH / 2;
  const block = scene.add.rectangle(0, 0, W, H, 0x000000, 0).setOrigin(0).setInteractive(); // swallows clicks
  c.add([fill, pic, block]);

  // the column stays on screen whatever the picture's scale (stats box included)
  const bw = 340;
  const st = scene.add
    .text(0, 0, lig(stats.join('\n')), { fontFamily: FONT, wordWrap: { width: 400 }, fontSize: stats.length > 3 ? '24px' : '30px', fontStyle: 'bold', color: '#fff3c4', stroke: '#2b2340', strokeThickness: 6, align: 'center', lineSpacing: 6 })
    .setOrigin(0.5);
  const sw = st.width + 44;
  const sh = st.height + 28;
  const half = Math.max(bw, sw) / 2 + 16;
  const cx = Phaser.Math.Clamp(left + picW * layout.x, half, W - half);
  const sy = top + picH * layout.y;
  const sbox = scene.add.graphics();
  sbox.fillStyle(0x1a1428, 0.9).fillRect(-sw / 2, -sh / 2, sw, sh).lineStyle(4, 0xffd166, 1).strokeRect(-sw / 2 + 3, -sh / 2 + 3, sw - 6, sh - 6);
  c.add(scene.add.container(cx, sy, [sbox, st]));

  const bh = 58;
  const gap = 80;
  // never on top of the stats box
  let by = Math.max(layout.buttonsY !== undefined ? top + picH * layout.buttonsY : 0, sy + sh / 2 + 24 + bh / 2);
  by = Math.min(by, H - 16 - bh / 2 - gap * (buttons.length - 1));
  menuButtons(scene, c, buttons, cx, by, gap, { width: bw, height: bh, fontSize: 26, face: 0xfff3c4 });

  scene.tweens.add({ targets: c, alpha: 1, duration: 600, ease: 'Cubic.easeOut' });
  return c;
}

/**
 * Full-screen story page (a comic panel, a picture): fitted to the screen, the
 * sides filled with a darkened copy, one "Continuer" button bottom-right.
 */
export function storyPage(scene: Phaser.Scene, image: string, label: string, onContinue: () => void): Phaser.GameObjects.Container {
  const { width: W, height: H } = scene.scale;
  const c = scene.add.container(0, 0).setDepth(210).setAlpha(0);
  const tex = scene.textures.get(image).getSourceImage() as HTMLImageElement;
  const fill = scene.add.image(W / 2, H / 2, image).setTint(0x3a3a4c);
  fill.setScale(Math.max(W / tex.width, H / tex.height));
  // leave a strip for the button when the picture would fill the whole height
  const sc = Math.min(W / tex.width, (H - 70) / tex.height);
  const pic = scene.add.image(W / 2, (H - 70) / 2, image).setScale(sc);
  const block = scene.add.rectangle(0, 0, W, H, 0x000000, 0).setOrigin(0).setInteractive();
  c.add([fill, pic, block]);
  menuButtons(scene, c, [{ label, action: onContinue, primary: true }], W / 2, H - 38, 0, { width: 300, height: 52, fontSize: 24 });
  scene.tweens.add({ targets: c, alpha: 1, duration: 500, ease: 'Cubic.easeOut' });
  return c;
}
