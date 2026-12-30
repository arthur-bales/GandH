import Phaser from 'phaser';
import type { Character } from '../characters/Character';
import { DEPTH } from '../config/gameConfig';
import { FX, VISUALS } from '../config/visuals';
import type { BuiltLevel } from '../levels/LevelLoader';
import type { PlatformDef } from '../levels/types';
import type { Light } from './LightMap';
import { Stage } from './Stage';
import { FXT, silhouette, softShadow } from './textures';

/** Lights painted on the decor sprites: place (fraction of the picture), reach, colour, strength. */
interface Glow {
  u: number;
  v: number;
  radius: number;
  color: number;
  intensity: number;
  flicker?: number;
  pulse?: number;
}
const GLOWS: Record<string, Glow[]> = {
  tree_purple: [
    { u: 0.21, v: 0.47, radius: 130, color: 0xffb45c, intensity: 0.5, flicker: 0.8 },
    { u: 0.8, v: 0.45, radius: 130, color: 0xffb45c, intensity: 0.5, flicker: 0.8 },
    { u: 0.55, v: 0.84, radius: 150, color: 0x9a8cff, intensity: 0.28, pulse: 0.4 },
  ],
  tree_fruit: [{ u: 0.48, v: 0.3, radius: 190, color: 0xffd98a, intensity: 0.22, pulse: 0.3 }],
  flowers: [{ u: 0.5, v: 0.3, radius: 80, color: 0x86b8ff, intensity: 0.24, pulse: 0.5 }],
  flower_pink: [{ u: 0.5, v: 0.4, radius: 90, color: 0xff9a80, intensity: 0.26, pulse: 0.4 }],
  mushrooms_purple: [{ u: 0.3, v: 0.4, radius: 80, color: 0xa58cff, intensity: 0.28, pulse: 0.4 }],
  stump_hollow: [{ u: 0.88, v: 0.4, radius: 60, color: 0x8fb0ff, intensity: 0.22, pulse: 0.4 }],
  statue: [{ u: 0.48, v: 0.28, radius: 70, color: 0x7fe6ff, intensity: 0.34, pulse: 0.6 }],
  roots_strip: [{ u: 0.5, v: 0.3, radius: 120, color: 0x86c8ff, intensity: 0.26, pulse: 0.4 }],
};
const PAD_COLORS: Record<string, number> = { mushroom_purple_big: 0x7f9bff, mushroom_teal: 0x6fd8e6 };

/** Width of the contact shadow under the objects of a level (px). */
const CONTACT: Record<string, number> = { sign: 84, checkpoint: 70, barkTarget: 100, bouncePad: 80, lever: 66, digSpot: 90, hazard: 104, gate: 90 };

const TREES = new Set(['tree_big', 'tree_fruit', 'tree_purple', 'tree_small']);
const FLOWERS = new Set(['flowers', 'flower_pink', 'mushroom_flat', 'grass_tuft', 'plant_leaves']);
const BUSHES = new Set(['bush', 'bush_round']);
/** These already bend when somebody runs through them. */
const REACTS = new Set(['bush', 'bush_round', 'flowers', 'flower_pink', 'grass_tuft', 'plant_leaves']);
/** On the ground, but flat or hanging: no contact shadow. */
const NO_CONTACT = new Set(['pit_shade', 'soft_glow']);

/** Shadows need to be stronger to read on dark grass. */
const GRASS = 1.6;
/** Plants close to the eye, against the light. */
const NEAR_COLOR = '#0d0a1a';

/** Lighting, shadows and atmosphere of the platformer levels. */
export function dressForest(scene: Phaser.Scene, level: BuiltLevel, chars: readonly Character[], npcs: Iterable<Phaser.GameObjects.Sprite>, active: () => Character): Stage {
  const { def } = level;
  const forest = def.theme.tileset === 'forest';
  const preset = VISUALS[def.id as 'forest1' | 'forest2'] ?? (forest ? VISUALS.forest1 : VISUALS.other);
  const ground = def.spawns.dog.y;
  const viewH = scene.cameras.main.height / scene.cameras.main.zoom;
  const restY = ground - 40 - viewH * 0.6; // top of the view when walking on the ground (CameraController)
  const stage = new Stage(scene, preset, {
    lightDepth: DEPTH.foreground + 5,
    shadowDepth: DEPTH.objects - 1.5,
    moving: { supports: [...level.movingPlatforms, ...level.crates].map((o) => o.body), depth: DEPTH.objects + 0.5 },
    motes: { back: DEPTH.platforms - 4, front: DEPTH.foreground + 6, floor: ground },
    restY,
  });
  stage.progress = () => (stage.view.x + stage.view.w / 2) / def.width;

  // --- shadows of what moves
  const S = stage.shadows;
  for (const p of def.platforms) S.supports.push({ left: p.x, right: p.x + p.width, top: p.y });
  for (const c of chars) S.add(c, c.def.body.width * 1.7, () => c.y, GRASS);
  for (const n of npcs) S.add(n, 74, () => n.y, GRASS);
  for (const c of level.crates) S.add(c, c.displayWidth, () => c.body.bottom, GRASS);
  for (const b of level.biscuits) S.add(b, 34, () => b.y + 18, 0.9);

  if (forest) {
    occlusion(stage, level);
    lights(stage, level, active);
    depthPlanes(stage, level, ground, restY);
  }
  return stage;
}

// -------------------------------------------------------------------- occlusion
/** Ambient occlusion: worked out once from the shape of the level, drawn with a few stretched gradients. */
function occlusion(stage: Stage, level: BuiltLevel): void {
  const { scene } = stage;
  const { def } = level;
  const A = FX.ao;
  const put = (tex: string, x: number, y: number, w: number, h: number, alpha: number, depth: number, flipX = false, flipY = false) => {
    const img = scene.add.image(x, y, tex).setOrigin(0, 0).setDisplaySize(w, h).setTint(A.color).setAlpha(alpha).setDepth(depth).setFlip(flipX, flipY);
    stage.statics.add(img);
    return img;
  };
  const blocks = def.platforms.filter((p) => !p.sprite && p.style !== 'floating');
  const bottomOf = (p: PlatformDef) => p.y + p.height;
  const at = (p: PlatformDef) => DEPTH.platforms + def.platforms.indexOf(p) * 0.01 + 0.006; // just above its own tiles

  for (const p of blocks) {
    const cliff = bottomOf(p) < def.height;
    // the light fades with depth; the underside of a cliff is in the shade
    const start = cliff ? Math.max(p.y + 60, bottomOf(p) - 190) : p.y + 44;
    put(FXT.down, p.x, start, p.width, bottomOf(p) - start, cliff ? A.corner * 1.15 : A.depth, at(p));
    for (const q of blocks) {
      if (q === p || cliff) continue;
      // foot of a taller block standing in this one: the corners on both sides
      if (q.y < p.y && bottomOf(q) >= p.y && q.x < p.x + p.width && q.x + q.width > p.x) {
        const h = Math.min(170, p.height);
        if (q.x > p.x) put(FXT.side, q.x - 58, p.y - 4, 58, h, A.corner, at(p), true);
        if (q.x + q.width < p.x + p.width) put(FXT.side, q.x + q.width, p.y - 4, 58, h, A.corner, at(p));
      }
    }
  }

  // shade cast on the ground by everything that hangs above it (cliffs, islands)
  for (const q of def.platforms) {
    const low = q.sprite ? q.y + 60 : bottomOf(q);
    if (!q.sprite && low >= def.height) continue;
    const cx = q.x + q.width / 2;
    const under = blocks.filter((p) => p !== q && p.y >= low && cx >= p.x && cx <= p.x + p.width).sort((a, b) => a.y - b.y)[0];
    if (!under) continue;
    const up = under.y - low;
    if (up > 420) continue;
    const s = softShadow(scene, cx, under.y + 5, q.width * 1.05, 26, 0.55 * (1 - up / 520)).setDepth(DEPTH.objects - 3.5);
    stage.statics.add(s);
  }

  // under the objects and the plants
  const contact = (x: number, y: number, w: number, k = 1) => {
    stage.statics.add(softShadow(scene, x, y + 3, w, Phaser.Math.Clamp(w * 0.15, 9, 20), A.contact * k).setDepth(DEPTH.objects - 3.2));
  };
  for (const o of def.objects) {
    const w = CONTACT[o.type];
    if (!w || (o.type === 'gate' && o.y + o.height < def.spawns.dog.y - 40)) continue;
    if (o.type === 'gate') contact(o.x + o.width / 2, o.y + o.height, o.width * 1.1);
    else if (o.type === 'hazard') contact(o.x + o.width / 2, o.y + o.height, w);
    else contact(o.x, o.y, w);
  }
  for (const { def: d, img } of level.decor) {
    if ((d.layer ?? 'mid') !== 'mid' || d.anchor === 'top' || NO_CONTACT.has(d.key)) continue;
    contact(d.x, d.y - 8, img.displayWidth * 0.72);
  }
  // pits: same shade as before, but it no longer draws a line in the air above the edge
  for (const { def: d, img } of level.decor) {
    if (d.key !== 'pit_shade') continue;
    const { displayWidth: w, displayHeight: h } = img;
    img.setTexture(FXT.pit).setTint(0x0c0810).setDisplaySize(w, h);
  }
  // burrows: the roof hides the light
  for (const o of def.objects) {
    if (o.type !== 'narrowPassage') continue;
    put(FXT.down, o.x, o.y - 6, o.width, o.height * 0.8, 0.7, DEPTH.platforms + 2.1, false, true);
    stage.map?.darks.push({ x: o.x - 26, y: o.y - 34, w: o.width + 52, h: o.height + 54, alpha: 0.32 });
  }
}

// -------------------------------------------------------------------- lights
function lights(stage: Stage, level: BuiltLevel, active: () => Character): void {
  const { map } = stage;
  if (!map) return;
  const { def } = level;

  // lanterns: a dying ember, then a real flame once Harley or Georges has gone by
  for (const cp of level.checkpoints) {
    if (!cp.lamp) continue;
    const l = map.add({ x: cp.lamp.x, y: cp.lamp.y, radius: 300, color: cp.lamp.color, intensity: 0.5, flicker: 1 });
    l.level = 0.12;
    stage.onUpdate.push((_t, dt) => (l.level += ((cp.reached ? 1 : 0.12) - l.level) * Math.min(1, dt * 3)));
  }
  // rune stones: a pulse, steady and brighter once awake
  for (const b of level.barkTargets) {
    const l = map.add({ x: b.x, y: b.y - 62, radius: 190, color: 0x66dcff, intensity: 0.85, pulse: 0.35 });
    l.level = 0.5;
    stage.onUpdate.push((_t, dt) => (l.level += ((b.triggered ? 1 : 0.5) - l.level) * Math.min(1, dt * 3)));
  }
  // slabs: their rune lights up under the weight
  for (const p of level.plates) {
    const l = map.add({ x: p.x, y: p.y - 14, radius: 130, color: 0x6fe7ff, intensity: 0.8 });
    l.level = 0;
    stage.onUpdate.push((_t, dt) => (l.level += ((p.pressed ? 1 : 0) - l.level) * Math.min(1, dt * 8)));
  }
  for (const o of def.objects) {
    if (o.type === 'bouncePad') map.add({ x: o.x, y: o.y - 60, radius: 150, color: PAD_COLORS[o.skin ?? ''] ?? 0xd08cff, intensity: 0.42, pulse: 0.35 });
  }
  // the biscuits shine a little on what is around them
  for (const b of level.biscuits) {
    const l = map.add({ x: b.x, y: b.y, radius: 82, color: 0xffcf6a, intensity: 0.34 });
    stage.onUpdate.push(() => {
      l.level = b.scene && !b.collected ? b.alpha : 0;
      if (l.level > 0) l.y = b.y;
    });
  }
  for (const { def: d, img } of level.decor) {
    for (const g of GLOWS[d.key] ?? []) {
      const u = d.flipX ? 1 - g.u : g.u;
      const top = d.anchor === 'top' ? img.y : img.y - img.displayHeight;
      const k = d.layer === 'back' ? 0.8 : 1;
      const s = Phaser.Math.Clamp(d.scale ?? 1, 0.6, 1.3);
      map.add({ x: img.x + (u - 0.5) * img.displayWidth, y: top + g.v * img.displayHeight, radius: g.radius * s, color: g.color, intensity: g.intensity * k, flicker: g.flicker, pulse: g.pulse });
    }
  }
  for (const p of def.platforms) {
    if (p.sprite?.startsWith('island')) map.add({ x: p.x + p.width / 2, y: p.y + 40, radius: 130, color: 0xb9a0ff, intensity: 0.24, pulse: 0.4 });
  }
  // barely visible light on the active character, so that it reads well in the dark areas
  const hero = map.add({ x: 0, y: 0, radius: 210, color: 0xfff0dc, intensity: 0.2 });
  stage.onUpdate.push((_t, dt) => {
    const a = active();
    const k = Math.abs(a.x - hero.x) > 900 ? 1 : Math.min(1, dt * 9);
    hero.x += (a.x - hero.x) * k;
    hero.y += (a.y - 45 - hero.y) * k;
  });
  // the van drives away with its headlights on
  if (level.vehicle) headlights(stage, level.vehicle);
}

function headlights(stage: Stage, van: Phaser.GameObjects.Image): void {
  const map = stage.map!;
  const dir = van.flipX ? -1 : 1;
  const beam: Light = map.add({ x: van.x, y: van.y, radius: 520, color: 0xffeec0, intensity: 1, beam: true, squash: 0.5 });
  beam.rotation = dir > 0 ? 0.05 : Math.PI - 0.05;
  beam.level = 0;
  const lamp = map.add({ x: van.x, y: van.y, radius: 70, color: 0xffeec0, intensity: 0.9 });
  lamp.level = 0;
  stage.onUpdate.push((_t, dt) => {
    const on = van.getData('lights') ? 1 : 0;
    beam.level = lamp.level = beam.level + (on - beam.level) * Math.min(1, dt * 14);
    beam.x = lamp.x = van.x + dir * van.displayWidth * 0.46;
    beam.y = lamp.y = van.y - van.displayHeight * 0.4;
  });
}

// -------------------------------------------------------------------- planes
/** Silhouettes, mist, rays of sunlight and close foliage: planes sliding at their own speed. */
function depthPlanes(stage: Stage, level: BuiltLevel, ground: number, restY: number): void {
  const { scene } = stage;
  const { def } = level;
  const rnd = new Phaser.Math.RandomDataGenerator([def.id]);
  const P = def.theme.propPrefix ?? '';

  // far trees, between the painted backdrop and the trees of the level
  const FAR = 0.5;
  const far = stage.addRow(FAR, DEPTH.platforms - 8, 'level', restY);
  const reach = def.width * FAR + 1400;
  for (let x = 60; x < reach; x += rnd.between(430, 820)) {
    const key = rnd.pick(['tree_big', 'tree_small', 'tree_big']);
    far.add(P + key, x, ground + 44, rnd.realInRange(0.8, 1.1), { tint: 0x56547f, flipX: rnd.frac() < 0.5 });
  }

  // mist: behind the trees of the level, then very lightly at their feet
  stage.mist.add({ y: ground - 60, height: 330, depth: DEPTH.platforms - 7, f: 0.6, drift: 9, tint: 0x8f86c4, alpha: 0.27 });
  stage.mist.add({ y: ground - 14, height: 150, depth: DEPTH.platforms - 4.5, f: 0.85, drift: 16, tint: 0xb0a4d8, alpha: 0.2 });

  // sunlight through the leaves, stronger where the forest opens up
  const RAYS = 0.72;
  const rays = stage.addRow(RAYS, DEPTH.platforms - 6, 'top');
  const shafts: { img: Phaser.GameObjects.Image; base: number; seed: number }[] = [];
  for (let x = 380; x < def.width * RAYS + 1200; x += rnd.between(420, 760)) {
    const near = Phaser.Math.Clamp(x / (def.width * RAYS), 0, 1);
    const img = rays.add(FXT.shaft, x, -40, 1, { tint: 0xffc890, blend: Phaser.BlendModes.ADD });
    if (!img) continue;
    img.setDisplaySize(rnd.between(260, 420), rnd.between(520, 640));
    shafts.push({ img, base: 0.1 + 0.13 * near * near, seed: x });
  }
  stage.onUpdate.push((t) => {
    for (const s of shafts) if (s.img.visible) s.img.setAlpha(s.base * (0.72 + 0.28 * Math.sin(t * 0.5 + s.seed)));
  });

  // leaves close to the eye, along the edges of the screen only
  const NEAR = 1.3;
  const low = stage.addRow(NEAR, DEPTH.foreground + 3, 'bottom');
  const high = stage.addRow(NEAR, DEPTH.foreground + 3, 'top');
  const end = def.width * NEAR + 400;
  for (let x = 200; x < end; x += rnd.between(520, 1050)) {
    const key = rnd.pick(['grass_tuft', 'plant_leaves', 'bush_round']);
    const scale = key === 'bush_round' ? 1.5 : key === 'plant_leaves' ? 1.3 : 2;
    const h = scene.textures.exists(P + key) ? scene.textures.get(P + key).getSourceImage().height * scale : 100;
    low.add(silhouette(scene, P + key, NEAR_COLOR), x, h - rnd.between(34, 58), scale, { alpha: 0.95, flipX: rnd.frac() < 0.5 });
  }
  for (let x = 700; x < end; x += rnd.between(900, 1700)) {
    high.add(silhouette(scene, P + rnd.pick(['vines1', 'vines2', 'vines4']), NEAR_COLOR), x, -70, 1.5, { alpha: 0.92, flipX: rnd.frac() < 0.5 });
  }

  // breeze in the plants of the level
  for (const { def: d, img } of level.decor) {
    if (d.sway) continue;
    if (TREES.has(d.key)) stage.breeze.add(img, 'tree', false);
    else if (BUSHES.has(d.key)) stage.breeze.add(img, 'bush', true);
    else if (FLOWERS.has(d.key)) stage.breeze.add(img, 'flower', REACTS.has(d.key));
  }
}
