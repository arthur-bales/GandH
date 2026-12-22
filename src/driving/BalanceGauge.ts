import Phaser from 'phaser';
import { DRIVING } from '../config/driving';
import { DRIVE_DEPTH } from './RoadManager';
import type { VehicleController } from './VehicleController';

const T = DRIVING.trial;
const RADIUS = 58;
/** The dial exaggerates the van's angle so that the zones are easy to read. */
const ZOOM = 1.5;

/** Small dial above the van during a jump: needle = its tilt, green = safe landing on a flat road. */
export class BalanceGauge {
  private g: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene) {
    this.g = scene.add.graphics().setDepth(DRIVE_DEPTH.effects);
  }

  update(van: VehicleController): void {
    const g = this.g;
    g.clear();
    if (van.grounded || van.crashed || !van.controlsEnabled || van.airTime < 0.08) return;
    g.setPosition(van.x, Math.max(130, van.y - 175));
    const up = -Math.PI / 2;
    const band = (from: number, to: number, color: number) =>
      g.lineStyle(12, color, 1).beginPath().arc(0, 0, RADIUS, up + from * ZOOM, up + to * ZOOM).strokePath();
    const end = T.crashAngle + 0.3;
    g.lineStyle(20, 0x2b2340, 0.9).beginPath().arc(0, 0, RADIUS, up - end * ZOOM - 0.06, up + end * ZOOM + 0.06).strokePath();
    band(-end, end, 0xe63946);
    band(-T.crashAngle, T.crashAngle, 0xffd166);
    band(-T.perfectAngle, T.perfectAngle, 0x52b788);
    const a = up + Phaser.Math.Clamp(van.angle, -end, end) * ZOOM;
    g.lineStyle(9, 0x2b2340, 1).lineBetween(0, 0, Math.cos(a) * 62, Math.sin(a) * 62);
    g.lineStyle(4, 0xffffff, 1).lineBetween(0, 0, Math.cos(a) * 60, Math.sin(a) * 60);
  }
}
