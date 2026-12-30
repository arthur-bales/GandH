import Phaser from 'phaser';
import { ROAD } from '../config/road';
import type { DrivingObstacleDef } from '../levels/types';
import { DRIVE_DEPTH, ROAD_LAYOUT } from './RoadManager';
import { softShadow } from '../render/textures';
import type { VehicleController } from './VehicleController';

/** Look and hit box of each kind of obstacle (world px; `halfW` / `height` are a bit smaller than the picture). */
const KINDS: Record<DrivingObstacleDef['kind'], { key: string; scale: number; halfW: number; height: number }> = {
  log: { key: 'forest_log_moss1', scale: 1, halfW: 40, height: 32 },
  rocks: { key: ROAD.prefix + 'rocks_big', scale: 0.75, halfW: 50, height: 46 },
};
/** The van's ends are forgiving: only this half width of it can touch an obstacle. */
const VAN_HALF_W = 90;

/** Things lying across the road that can only be jumped, from the bump before them. */
export class ObstacleManager {
  private items: { x: number; halfW: number; height: number }[] = [];

  constructor(scene: Phaser.Scene, defs: DrivingObstacleDef[]) {
    for (const d of defs) {
      const k = KINDS[d.kind];
      softShadow(scene, d.x, ROAD_LAYOUT.laneY + 13, k.halfW * 2.7, 22, 0.6).setDepth(DRIVE_DEPTH.enemies - 2);
      scene.add
        .image(d.x, ROAD_LAYOUT.laneY + 16, k.key)
        .setOrigin(0.5, 1)
        .setScale(k.scale)
        .setDepth(DRIVE_DEPTH.enemies - 1);
      this.items.push({ x: d.x, halfW: k.halfW, height: k.height });
    }
  }

  /**
   * True when the van runs into an obstacle (false while it flies over). Once its middle is
   * past, the jump is won: a rear wheel brushing the obstacle is forgiven.
   */
  hits(van: VehicleController): boolean {
    return this.items.some((o) => van.x < o.x && o.x - van.x < o.halfW + VAN_HALF_W && van.y > ROAD_LAYOUT.laneY - o.height);
  }
}
