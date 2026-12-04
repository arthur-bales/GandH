import Phaser from 'phaser';
import { FONT } from '../config/gameConfig';
import { AssetLoader } from '../core/AssetLoader';
import { generateCommonTextures } from '../utils/ProvisionalTextures';
import { FIRST_LEVEL, sceneForLevel } from '../levels';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload(): void {
    const { width, height } = this.scale;
    const bar = this.add.graphics();
    const label = this.add.text(width / 2, height / 2 - 40, 'Chargement…', { fontFamily: FONT, fontSize: '24px', color: '#ffffff' }).setOrigin(0.5);
    this.load.on(Phaser.Loader.Events.PROGRESS, (v: number) => {
      bar.clear().fillStyle(0xffffff, 0.2).fillRoundedRect(width / 2 - 200, height / 2, 400, 16, 8);
      bar.fillStyle(0xffd166, 1).fillRoundedRect(width / 2 - 200, height / 2, Math.max(16, 400 * v), 16, 8);
    });
    this.load.once(Phaser.Loader.Events.COMPLETE, () => label.destroy());
    AssetLoader.queue(this);
  }

  create(): void {
    generateCommonTextures(this);
    const params = new URLSearchParams(window.location.search);
    if (params.has('anims')) {
      this.scene.start('AnimViewer', { standalone: true });
      return;
    }
    // ?play or ?level=… skips the title screen (handy for testing)
    if (params.has('play') || params.has('level')) {
      const id = params.get('level') ?? FIRST_LEVEL;
      this.scene.start(sceneForLevel(id) ?? 'Game', { levelId: id });
      return;
    }
    this.scene.start('Title');
  }
}
