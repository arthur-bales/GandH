import Phaser from 'phaser';
import { buildAssetList } from '../config/assets';

/** Queues every registered asset and records the ones that failed to load. */
export class AssetLoader {
  static readonly failed = new Set<string>();

  static queue(scene: Phaser.Scene): void {
    for (const a of buildAssetList()) {
      switch (a.type) {
        case 'spritesheet':
          scene.load.spritesheet(a.key, a.url, { frameWidth: a.frameWidth, frameHeight: a.frameHeight });
          break;
        case 'image':
          scene.load.image(a.key, a.url);
          break;
        case 'audio':
          scene.load.audio(a.key, a.url);
          break;
      }
    }
    scene.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, (file: Phaser.Loader.File) => {
      AssetLoader.failed.add(file.key);
      console.warn(`[assets] failed to load "${file.key}" (${file.url})`);
    });
  }
}
