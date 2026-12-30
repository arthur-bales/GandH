import Phaser from 'phaser';
import { ROAD } from '../config/road';
import type { DrivingLevelDefinition } from '../levels/types';

/**
 * Vertical layout of a driving level (world px; the camera never scrolls
 * vertically, the logical screen is 720 px high).
 */
export const ROAD_LAYOUT = {
  /** Top edge of the road strip. */
  roadTop: 500,
  /** Wheels / feet line: middle of the near lane. */
  get laneY(): number {
    return this.roadTop + Math.round(ROAD.manifest.road.h * 0.74);
  },
};

export const DRIVE_DEPTH = {
  sky: -100,
  clouds: -90,
  mountains: -80,
  hills: -70,
  trees: -60,
  verge: -20,
  propsBack: -10,
  house: -9,
  road: 0,
  bump: 1,
  lines: 2,
  biscuits: 15,
  enemies: 20,
  vehicle: 25,
  propsFront: 40,
  effects: 50,
} as const;

interface ParallaxLayer {
  obj: Phaser.GameObjects.TileSprite;
  factor: number;
  /** Extra drift (px/s), e.g. clouds. */
  drift: number;
  offset: number;
}

/**
 * The road and its surroundings: sky, parallax landscape (4 layers cut from the
 * provided backdrop sheet), grass verge, tiled road, soil, bumps, checkered lines,
 * roadside props and the house. Also answers "where is the road surface at x?".
 * Knows nothing about the van or the protesters.
 */
export class RoadManager {
  private layers: ParallaxLayer[] = [];
  private bumps: { x: number; w: number }[] = [];
  private sky!: Phaser.GameObjects.Graphics;
  house!: Phaser.GameObjects.Image;
  /** What stands on the verge (contact shadows, street lamps). */
  readonly standing: { key: string; x: number; w: number; h: number; flipX: boolean }[] = [];

  constructor(private scene: Phaser.Scene, readonly def: DrivingLevelDefinition) {
    this.buildBackground();
    this.buildGround();
    this.buildBumps();
    this.buildProps();
    this.buildHouse();
  }

  // ------------------------------------------------------------------ surface
  /** Height of the road surface above the flat road at world x (bumps). */
  rise(x: number): number {
    const b = ROAD.manifest.bump;
    for (const bp of this.bumps) {
      if (x < bp.x || x >= bp.x + bp.w) continue;
      const f = (x - bp.x) / b.step;
      const i = Math.floor(f);
      const a = b.rise[Math.min(i, b.rise.length - 1)];
      const c = b.rise[Math.min(i + 1, b.rise.length - 1)];
      // the sprite starts / ends a few px above the flat road: that offset is faded out
      // smoothly (smoothstep over 120 px) so the wheels meet no step and no kink
      const r = a + (c - a) * (f - i);
      const fade = (d: number, off: number) => (d >= 120 ? 0 : off * (1 - Phaser.Math.SmoothStep(d, 0, 120)));
      return Math.max(0, r - fade(x - bp.x, b.rise[0]) - fade(bp.x + bp.w - x, b.rise[b.rise.length - 1]));
    }
    return 0;
  }

  /** World y of the wheels' contact line at x. */
  groundY(x: number): number {
    return ROAD_LAYOUT.laneY - this.rise(x);
  }

  /** Slope dy/dx of the surface at x (negative = going up). */
  slope(x: number): number {
    return (this.groundY(x + 6) - this.groundY(x - 6)) / 12;
  }

  // ------------------------------------------------------------------ build
  private tile(key: string, y: number, depth: number, factor: number, drift = 0, origin = 0): ParallaxLayer {
    const tex = this.scene.textures.get(key).getSourceImage();
    const obj = this.scene.add
      .tileSprite(0, y, this.scene.scale.width, tex.height, key)
      .setOrigin(0, origin)
      .setScrollFactor(0)
      .setDepth(depth);
    const layer = { obj, factor, drift, offset: 0 };
    this.layers.push(layer);
    return layer;
  }

  private buildBackground(): void {
    const s = this.scene;
    const L = ROAD.manifest.layers;
    // sky: vertical gradient from the backdrop's own blue
    const top = Phaser.Display.Color.HexStringToColor(ROAD.manifest.sky);
    const deep = Phaser.Display.Color.IntegerToColor(Phaser.Display.Color.GetColor(Math.round(top.red * 0.72), Math.round(top.green * 0.86), Math.round(top.blue * 0.98)));
    this.sky = s.add.graphics().setScrollFactor(0).setDepth(DRIVE_DEPTH.sky);
    this.sky.fillGradientStyle(deep.color, deep.color, top.color, top.color, 1).fillRect(0, 0, 4000, 520);
    this.tile(ROAD.prefix + 'bg_clouds', 14, DRIVE_DEPTH.clouds, 0.03, 9);
    const treesBottom = ROAD_LAYOUT.roadTop - 36;
    this.tile(ROAD.prefix + 'bg_mountains', treesBottom - L.bg_trees.h - 40, DRIVE_DEPTH.mountains, 0.07);
    this.tile(ROAD.prefix + 'bg_hills', treesBottom - L.bg_trees.h + 70, DRIVE_DEPTH.hills, 0.14);
    this.tile(ROAD.prefix + 'bg_trees', treesBottom, DRIVE_DEPTH.trees, 0.32, 0, 1);
  }

  private buildGround(): void {
    const M = ROAD.manifest;
    const y = ROAD_LAYOUT.roadTop;
    this.tile(ROAD.verge, y + 10, DRIVE_DEPTH.verge, 1, 0, 1);
    this.tile(ROAD.road, y, DRIVE_DEPTH.road, 1);
    this.tile(ROAD.soil, y + M.road.h - 6, DRIVE_DEPTH.road - 1, 1);
    for (const x of this.def.lines) {
      this.scene.add.image(x, y, ROAD.finish).setOrigin(0.5, 0).setDepth(DRIVE_DEPTH.lines).setDisplaySize(M.finish.w, M.road.h);
    }
  }

  private buildBumps(): void {
    const b = ROAD.manifest.bump;
    // the bump sprite is cut from the same sheet as the road: align their source rows
    const top = ROAD_LAYOUT.roadTop - (ROAD.manifest.road.srcTop - b.srcTop) * ROAD.manifest.scale;
    for (const x of this.def.bumps) {
      this.scene.add.image(x, top, ROAD.bump).setOrigin(0, 0).setDepth(DRIVE_DEPTH.bump);
      this.bumps.push({ x, w: b.w });
    }
  }

  private buildProps(): void {
    const s = this.scene;
    for (const p of this.def.props) {
      const key = s.textures.exists(ROAD.prefix + p.key) ? ROAD.prefix + p.key : p.key;
      if (!s.textures.exists(key)) {
        console.warn(`[level ${this.def.id}] unknown prop "${p.key}"`);
        continue;
      }
      const front = p.layer === 'front';
      const img = s.add
        .image(p.x, front ? 728 : ROAD_LAYOUT.roadTop + 8, key)
        .setOrigin(0.5, 1)
        .setScale(p.scale ?? 1)
        .setFlipX(!!p.flipX)
        .setDepth(front ? DRIVE_DEPTH.propsFront : DRIVE_DEPTH.propsBack);
      if (!front) this.standing.push({ key: p.key, x: p.x, w: img.displayWidth, h: img.displayHeight, flipX: !!p.flipX });
    }
  }

  private buildHouse(): void {
    const h = this.def.house;
    this.house = this.scene.add.image(h.x, ROAD_LAYOUT.roadTop + 12, ROAD.house).setOrigin(0.5, 1).setDepth(DRIVE_DEPTH.house);
    this.standing.push({ key: 'house', x: h.x, w: this.house.displayWidth, h: this.house.displayHeight, flipX: false });
    // chimney smoke (the wisp of the source picture was green-keyed: drawn here instead)
    const chimneyX = this.house.x + this.house.displayWidth * 0.22;
    const chimneyY = this.house.y - this.house.displayHeight * 0.96;
    this.scene.time.addEvent({
      delay: 650,
      loop: true,
      callback: () => {
        const p = this.scene.add.image(chimneyX, chimneyY, 'soft_glow').setTint(0xe8e4f0).setAlpha(0.55).setScale(0.12).setDepth(DRIVE_DEPTH.house - 1);
        this.scene.tweens.add({ targets: p, x: p.x + Phaser.Math.Between(10, 30), y: p.y - 90, scale: 0.42, alpha: 0, duration: 2400, ease: 'Sine.easeOut', onComplete: () => p.destroy() });
      },
    });
  }

  /** Door of the house (world point at the foot of the steps). */
  get door(): { x: number; y: number } {
    return { x: this.house.x + (ROAD.manifest.house.doorX - 0.5) * this.house.displayWidth, y: this.house.y - 8 };
  }

  // ------------------------------------------------------------------ frame
  update(cam: Phaser.Cameras.Scene2D.Camera, dt: number): void {
    for (const l of this.layers) {
      l.offset += l.drift * dt;
      l.obj.tilePositionX = cam.scrollX * l.factor + l.offset;
    }
  }

  /** The screen got wider / narrower (rotation): stretch the screen-wide strips. */
  resize(width: number): void {
    for (const l of this.layers) l.obj.width = width;
  }
}
