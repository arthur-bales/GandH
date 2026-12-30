import Phaser from 'phaser';
import { BOSS_DEPTH, type BossArena } from '../boss/BossArena';
import type { ChihuahuaBoss } from '../boss/ChihuahuaBoss';
import type { Dog } from '../characters/Dog';
import { BOSS } from '../config/boss';
import { VISUALS } from '../config/visuals';
import { Stage } from './Stage';

/** The two table lamps (fraction of the room picture). */
const LAMPS: [number, number][] = [
  [0.0475, 0.61],
  [0.954, 0.61],
];

/** Lighting and shadows of the boss fight: an evening lit by two lamps. */
export function dressLivingRoom(scene: Phaser.Scene, arena: BossArena, harley: Dog, boss: ChihuahuaBoss): Stage {
  const stage = new Stage(scene, VISUALS.level4, {
    lightDepth: BOSS_DEPTH.effects - 5,
    shadowDepth: BOSS_DEPTH.shadows,
    ground: () => arena.groundY,
    motes: { back: BOSS_DEPTH.shadows - 1, front: BOSS_DEPTH.effects - 4 },
  });
  // (on the couch, at the end, Harley's shadow would fall on the floor in front of it)
  stage.shadows.add(harley, harley.def.body.width * 1.7, () => (harley.body.enable ? harley.y : -9999));
  stage.shadows.add(boss.sprite, BOSS.body.width * 1.4, () => arena.groundY - boss.lift);

  const { map } = stage;
  if (!map) return stage;
  const roomW = arena.width - arena.roomLeft * 2;
  const lamps = LAMPS.flatMap(([u, v]) => {
    const x = arena.roomLeft + u * roomW;
    const y = v * arena.height;
    scene.add.image(x, y, 'soft_glow').setTint(0xffc878).setBlendMode(Phaser.BlendModes.ADD).setScale(1.5).setAlpha(0.2).setDepth(BOSS_DEPTH.shadows - 2);
    return [
      map.add({ x, y, radius: 470, color: 0xffb060, intensity: 0.46, flicker: 0.15 }),
      map.add({ x, y, radius: 130, color: 0xffd9a0, intensity: 0.2 }),
    ];
  });
  // light bounced by the wall and the ceiling: the middle of the ring stays readable
  map.add({ x: arena.width / 2, y: arena.groundY - 60, radius: 520, color: 0xffd8b8, intensity: 0.4, squash: 0.62 });

  // second phase: the room turns red and the lamps tremble with her growls
  let rage = 0;
  stage.onUpdate.push((t, dt) => {
    const on = boss.rage && boss.health > 0 ? 1 : 0;
    rage += (on - rage) * Math.min(1, dt * 1.6);
    stage.mood.r = 1 + 0.08 * rage;
    stage.mood.g = 1 - 0.1 * rage;
    stage.mood.b = 1 - 0.08 * rage;
    for (const l of lamps) l.level = 1 - rage * (0.08 + 0.1 * Math.max(0, Math.sin(t * 7) * Math.sin(t * 17.3)));
  });
  return stage;
}
