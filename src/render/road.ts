import Phaser from 'phaser';
import { FX, VISUALS } from '../config/visuals';
import { DRIVE_DEPTH, ROAD_LAYOUT, type RoadManager } from '../driving/RoadManager';
import type { EnemyManager } from '../driving/EnemyManager';
import type { VehicleController } from '../driving/VehicleController';
import type { Biscuit } from '../objects/Biscuit';
import type { Light } from './LightMap';
import { Stage } from './Stage';
import { FXT, silhouette, softShadow } from './textures';

/** Head of each street lamp (fraction of its picture). */
const LAMPS: Record<string, [number, number]> = { lamp: [0.8, 0.05], lamp2: [0.8, 0.05], lamp3: [0.2, 0.05], lamp4: [0.8, 0.05] };
/** Windows and lantern of the house (fraction of its picture), reach, strength. */
const HOUSE: [number, number, number, number][] = [
  [0.505, 0.33, 120, 0.5],
  [0.235, 0.73, 110, 0.65],
  [0.8, 0.73, 110, 0.65],
  [0.515, 0.76, 90, 0.25],
  [0.64, 0.71, 190, 0.55],
];

/** Lighting, shadows and atmosphere of a driving level: from full daylight to sunset. */
export function dressRoad(scene: Phaser.Scene, road: RoadManager, van: VehicleController, enemies: EnemyManager, biscuits: Biscuit[]): Stage {
  const { def } = road;
  const D = DRIVE_DEPTH;
  const stage = new Stage(scene, VISUALS.road3, {
    lightDepth: D.propsFront + 5,
    shadowDepth: D.enemies - 2,
    ground: (x) => road.groundY(x),
    motes: { back: D.verge - 5, front: D.propsFront + 6 },
  });
  const { map, statics } = stage;
  stage.progress = () => van.x / def.width;
  /** 0 = daylight, 1 = sunset. */
  const dusk = () => Phaser.Math.SmoothStep(van.x / def.width, 0.5, 0.92);

  // --- shadows and occlusion
  for (const e of enemies.enemies) stage.shadows.add(e.sprite, 78, () => Math.min(e.sprite.y, ROAD_LAYOUT.laneY));
  for (const b of biscuits) stage.shadows.add(b, 34, () => b.y + 18, 0.6);
  const verge = ROAD_LAYOUT.roadTop + 6;
  for (const { x, w } of road.standing) statics.add(softShadow(scene, x, verge, w * 0.9, Phaser.Math.Clamp(w * 0.12, 10, 24), FX.ao.contact).setDepth(D.propsBack - 1));
  /** Strip as wide as the screen, fixed to it. */
  const strip = (y: number, h: number, tint: number, alpha: number, depth: number, flip = false) =>
    scene.add.image(0, y, FXT.down).setOrigin(0, 0).setScrollFactor(0).setDisplaySize(4000, h).setTint(tint).setAlpha(alpha).setDepth(depth).setFlipY(flip);
  strip(ROAD_LAYOUT.roadTop, 34, FX.ao.color, 0.4, D.road + 0.5, true); // foot of the verge
  strip(ROAD_LAYOUT.roadTop + 118, 44, FX.ao.color, 0.3, D.road + 0.5); // lower kerb

  // --- air between the planes of the landscape, and the sky turning to gold
  const glow = strip(0, 190, 0xff8a4a, 0, D.sky + 1);
  const night = strip(0, 330, 0x5a3f8f, 0, D.sky + 2, true);
  const veil = (y: number, h: number, depth: number) => scene.add.image(-1500, y, FXT.box).setOrigin(0, 0).setScrollFactor(0).setDisplaySize(5000, h).setDepth(depth);
  const haze = [
    { img: veil(20, 230, D.mountains + 1), day: 0.4 },
    { img: veil(60, 330, D.trees + 1), day: 0.3 },
  ];
  const day = Phaser.Display.Color.ValueToColor(0xbfe3f2);
  const gold = Phaser.Display.Color.ValueToColor(0xffb98a);

  // shadows of the clouds, crossing the fields
  const clouds = [0, 1, 2].map((i) => softShadow(scene, 0, 0, 760 + i * 130, 120, 0.2).setScrollFactor(0).setDepth(D.verge - 2 + i * 0.1));
  // bushes close to the eye: they show the speed
  const near = stage.addRow(1.35, D.propsFront + 3, 'bottom');
  const rnd = new Phaser.Math.RandomDataGenerator(['road']);
  for (let x = 700; x < def.width * 1.35 + 1500; x += rnd.between(900, 1900)) near.add(silhouette(scene, 'road_' + rnd.pick(['bush_pair', 'bush_long', 'bush3']), '#10201c'), x, 62, 1.35, { alpha: 0.94, flipX: rnd.frac() < 0.5 });

  // --- lights: they come on as the sun goes down
  const evening: Light[] = [];
  const bulbs: Phaser.GameObjects.Image[] = [];
  const addLight = (x: number, y: number, radius: number, intensity: number, color = 0xffc070, flicker = 0) => {
    const l = map?.add({ x, y, radius, color, intensity, flicker });
    if (l) evening.push(l);
  };
  const bulb = (x: number, y: number, s: number, depth: number) => {
    const b = scene.add.image(x, y, 'soft_glow').setTint(0xffdca0).setBlendMode(Phaser.BlendModes.ADD).setScale(s).setAlpha(0).setDepth(depth);
    bulbs.push(b);
    statics.add(b);
  };
  for (const { x, w, h, key, flipX } of road.standing) {
    const head = LAMPS[key];
    if (head) {
      const lx = x + ((flipX ? 1 - head[0] : head[0]) - 0.5) * w;
      const ly = ROAD_LAYOUT.roadTop + 8 - h * (1 - head[1]);
      addLight(lx, ly + 90, 260, 0.75);
      bulb(lx, ly + 4, 0.55, D.propsBack + 0.5);
    } else if (key === 'shop') addLight(x + w * 0.1, ROAD_LAYOUT.roadTop - h * 0.4, 170, 0.6);
  }
  const house = road.house;
  for (const [u, v, r, k] of HOUSE) addLight(house.x + (u - 0.5) * house.displayWidth, house.y - (1 - v) * house.displayHeight, r, k, 0xffb860, r > 150 ? 0.8 : 0);

  // the van: headlights at dusk, brake lights at any time
  const beam = map?.add({ x: 0, y: 0, radius: 620, color: 0xfff0c8, intensity: 0.95, beam: true, squash: 0.42 });
  const brake = map?.add({ x: 0, y: 0, radius: 110, color: 0xff3a2a, intensity: 1 });
  if (brake) brake.level = 0;
  // drawn on the van, so that they follow its tilt
  const lamp = (x: number, y: number, tint: number, s: number) => {
    const g = scene.add.image(x * van.displayWidth, y * van.displayWidth, 'soft_glow').setTint(tint).setBlendMode(Phaser.BlendModes.ADD).setScale(s).setAlpha(0);
    van.root.add(g);
    return g;
  };
  const headLamp = lamp(0.45, -0.18, 0xfff0c8, 0.5);
  const tailLamp = lamp(-0.485, -0.17, 0xff3a2a, 0.45);

  let shownDusk = -1;
  stage.onUpdate.push((t, dt) => {
    const k = dusk();
    if (Math.abs(k - shownDusk) > 0.002) {
      shownDusk = k;
      glow.setAlpha(0.95 * k);
      night.setAlpha(0.55 * k);
      const c = Phaser.Display.Color.Interpolate.ColorWithColor(day, gold, 100, k * 100);
      const tint = Phaser.Display.Color.GetColor(c.r, c.g, c.b);
      for (const h of haze) h.img.setTint(tint).setAlpha(h.day * (1 - 0.45 * k));
      for (const l of evening) l.level = k;
      for (const b of bulbs) b.setAlpha(0.9 * k);
    }
    const { view } = stage;
    clouds.forEach((c, i) => {
      const span = view.w + 1300;
      const x = (((i * span) / 3 + t * 16 - view.x * 0.5) % span + span) % span;
      c.setPosition(x - 650, 400 + i * 26).setAlpha(0.2 * (1 - 0.8 * k));
    });
    // van lights
    const a = van.root.rotation;
    const W = van.displayWidth;
    const at = (l: Light, x: number, y: number) => {
      l.x = van.root.x + (x * Math.cos(a) - y * Math.sin(a)) * W;
      l.y = van.root.y + (x * Math.sin(a) + y * Math.cos(a)) * W;
    };
    const on = Phaser.Math.SmoothStep(k, 0.12, 0.5) * (van.crashed ? 0.5 + 0.5 * Math.sign(Math.sin(t * 31)) : 1);
    headLamp.setAlpha(0.8 * on);
    tailLamp.setAlpha(tailLamp.alpha + ((van.braking ? 0.9 : 0.35 * on) - tailLamp.alpha) * Math.min(1, dt * 16));
    if (beam && brake) {
      at(beam, 0.46, -0.18);
      beam.rotation = a + 0.06;
      beam.level = on;
      at(brake, -0.5, -0.16);
      brake.level = tailLamp.alpha * 0.9;
    }
  });
  return stage;
}
