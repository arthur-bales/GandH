import Phaser from 'phaser';
import { FONT } from '../config/gameConfig';
import { CHARACTER_ORDER, CHARACTERS } from '../config/characters';
import { ANIMATION_SETTINGS, SPRITE_MANIFESTS, animKey, textureKey, type AnimName } from '../config/animations';
import { registerCharacterAnimations } from '../characters/animationRegistry';


/**
 * Test bench: plays every animation of every character side by side (V in game,
 * or ?anims in the URL). Shows frame count / fps / loop, the shared foot line,
 * and which animations are missing and what they fall back to.
 */
export class AnimViewerScene extends Phaser.Scene {
  private standalone = false;

  constructor() {
    super('AnimViewer');
  }

  init(data: { standalone?: boolean }): void {
    this.standalone = !!data?.standalone;
  }

  create(): void {
    const { width: W, height: H } = this.scale;
    this.add.rectangle(0, 0, W, H, 0xf4efe6, 1).setOrigin(0).setInteractive();
    this.add.text(W / 2, 26, 'Banc de test des animations', { fontFamily: FONT, fontSize: '26px', fontStyle: 'bold', color: '#2b2340' }).setOrigin(0.5);
    this.add.text(W / 2, 56, 'clic sur une animation : pause / lecture · la ligne rouge = ligne des pieds (ancrage)', { fontFamily: FONT, fontSize: '14px', color: '#555' }).setOrigin(0.5);

    let rowY = 80;
    for (const id of CHARACTER_ORDER) {
      const def = CHARACTERS[id];
      const available = registerCharacterAnimations(this, id);
      const names = Array.from(new Set([...(Object.keys(ANIMATION_SETTINGS[id]) as AnimName[])]));
      this.add.text(20, rowY, def.displayName, { fontFamily: FONT, fontSize: '20px', fontStyle: 'bold', color: '#2b2340' });
      if (available.size === 0) {
        this.add.text(160, rowY + 2, 'aucune spritesheet — en attente des fichiers', { fontFamily: FONT, fontSize: '16px', color: '#c0392b' });
        rowY += 50;
        continue;
      }
      const m = SPRITE_MANIFESTS[id];
      const cellW = 118;
      const cellH = def.visualHeight + 70;
      const perRow = Math.floor((W - 40) / cellW);
      names.forEach((name, i) => {
        const cx = 20 + (i % perRow) * cellW + cellW / 2;
        const top = rowY + 30 + Math.floor(i / perRow) * cellH;
        const foot = top + def.visualHeight + 18;
        const g = this.add.graphics();
        g.fillStyle(0xffffff, 1).fillRoundedRect(cx - cellW / 2 + 4, top, cellW - 8, cellH - 8, 10);
        g.lineStyle(1, 0xe74c3c, 0.8).lineBetween(cx - cellW / 2 + 10, foot, cx + cellW / 2 - 10, foot);
        const s = ANIMATION_SETTINGS[id][name];
        if (available.has(name)) {
          const spr = this.add.sprite(cx, foot, textureKey(id, name), 0).setOrigin(m.anchor.x, m.anchor.y).setScale(def.displayScale);
          spr.play({ key: animKey(id, name), repeat: -1, repeatDelay: s?.loop ? 0 : 400 });
          spr.setInteractive().on('pointerdown', () => (spr.anims.isPlaying ? spr.anims.pause() : spr.anims.resume()));
          const frames = s?.frames?.length ?? m.animations[name].frames;
          this.add.text(cx, foot + 6, `${name}\n${frames} fr · ${s?.fps ?? '?'} fps${s?.loop ? ' · boucle' : ''}`, { fontFamily: FONT, fontSize: '12px', color: '#2b2340', align: 'center' }).setOrigin(0.5, 0);
        } else {
          this.add.text(cx, top + 50, `${name}\nmanquante\n→ ${s?.fallback ?? 'idle'}`, { fontFamily: FONT, fontSize: '13px', color: '#c0392b', align: 'center' }).setOrigin(0.5);
        }
      });
      rowY += 40 + Math.ceil(names.length / perRow) * cellH;
    }

    const close = this.add.text(W - 20, 20, this.standalone ? '▶ Jouer' : '✕ Fermer (V)', { fontFamily: FONT, fontSize: '18px', fontStyle: 'bold', color: '#ffffff', backgroundColor: '#2b2340', padding: { x: 12, y: 6 } }).setOrigin(1, 0).setInteractive({ useHandCursor: true });
    close.on('pointerdown', () => this.close());
    this.input.keyboard?.on('keydown-V', (e: KeyboardEvent) => !e.repeat && this.close());
    this.input.keyboard?.on('keydown-ESC', (e: KeyboardEvent) => !e.repeat && this.close());
  }

  private close(): void {
    if (this.standalone) {
      this.scene.start('Game', {});
      return;
    }
    this.scene.stop();
  }
}
