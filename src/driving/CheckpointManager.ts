import Phaser from 'phaser';
import { Sfx } from '../audio/Sfx';
import { DRIVE_DEPTH, ROAD_LAYOUT } from './RoadManager';

const WAITING = 0xe63946;
const REACHED = 0x52b788;

/** Flags along the road: after an accident the van starts again from the last one it passed. */
export class CheckpointManager {
  private flags: { x: number; cloth: Phaser.GameObjects.Triangle }[];
  /** Where the van starts again. */
  respawnX: number;

  constructor(private scene: Phaser.Scene, xs: number[], startX: number) {
    this.respawnX = startX;
    const base = ROAD_LAYOUT.roadTop + 6;
    this.flags = xs.map((x) => {
      scene.add.rectangle(x, base, 8, 150, 0xf1faee).setOrigin(0.5, 1).setStrokeStyle(3, 0x2b2340).setDepth(DRIVE_DEPTH.propsBack + 1);
      const cloth = scene.add
        .triangle(x + 4, base - 150, 0, 0, 78, 27, 0, 54, WAITING)
        .setOrigin(0, 0)
        .setStrokeStyle(4, 0x2b2340)
        .setDepth(DRIVE_DEPTH.propsBack + 1);
      return { x, cloth };
    });
  }

  update(vanX: number): void {
    for (const f of this.flags) {
      if (vanX < f.x || f.x <= this.respawnX) continue;
      this.respawnX = f.x;
      f.cloth.setFillStyle(REACHED);
      this.scene.tweens.add({ targets: f.cloth, scaleX: { from: 0.2, to: 1 }, duration: 450, ease: 'Back.easeOut' });
      Sfx.play(this.scene, 'whoosh');
    }
  }
}
