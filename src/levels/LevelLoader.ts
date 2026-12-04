import Phaser from 'phaser';
import { DEPTH } from '../config/gameConfig';
import { CHARACTERS } from '../config/characters';
import { generateThemeTextures } from '../utils/ProvisionalTextures';
import type { LevelDefinition, PlatformDef } from './types';
import { Biscuit } from '../objects/Biscuit';
import { Crate } from '../objects/Crate';
import { Gate } from '../objects/Gate';
import { Lever } from '../objects/Lever';
import { MovingPlatform } from '../objects/MovingPlatform';
import { DigSpot } from '../objects/DigSpot';
import { BarkTarget } from '../objects/BarkTarget';
import { Checkpoint, Goal, Hazard, Sign, drawTunnel } from '../objects/Props';
import type { Activatable, Interactable } from '../objects/types';
import type { Character } from '../characters/Character';

/** Everything a loaded level exposes to the game systems. */
export interface BuiltLevel {
  def: LevelDefinition;
  solids: Phaser.Physics.Arcade.StaticGroup;
  oneWays: Phaser.Physics.Arcade.StaticGroup;
  gates: Gate[];
  crates: Crate[];
  movingPlatforms: MovingPlatform[];
  biscuits: Biscuit[];
  interactables: Interactable[];
  barkTargets: BarkTarget[];
  hazards: Hazard[];
  checkpoints: Checkpoint[];
  signs: Sign[];
  goal: Goal | null;
  parallax: { obj: Phaser.GameObjects.TileSprite; factor: number }[];
}

export interface LevelHooks {
  /** A biscuit was created after load (dig reward…). */
  onBiscuitSpawned(b: Biscuit): void;
  /** A character asked to bark (from an interactable). */
  requestBark(c: Character): void;
}

/** Builds a level from pure data. Contains no level-specific logic. */
export class LevelLoader {
  static build(scene: Phaser.Scene, def: LevelDefinition, hooks: LevelHooks): BuiltLevel {
    generateThemeTextures(scene, def.theme);
    const level: BuiltLevel = {
      def,
      solids: scene.physics.add.staticGroup(),
      oneWays: scene.physics.add.staticGroup(),
      gates: [],
      crates: [],
      movingPlatforms: [],
      biscuits: [],
      interactables: [],
      barkTargets: [],
      hazards: [],
      checkpoints: [],
      signs: [],
      goal: null,
      parallax: [],
    };

    LevelLoader.buildBackground(scene, def, level);
    def.platforms.forEach((p) => LevelLoader.buildPlatform(scene, def, p, level));

    const activatables = new Map<string, Activatable>();
    // first pass: things that can be targeted
    for (const o of def.objects) {
      if (o.type === 'gate') {
        const g = new Gate(scene, o.id, o.x, o.y, o.width, o.height);
        level.gates.push(g);
        activatables.set(o.id, g);
      } else if (o.type === 'movingPlatform') {
        const id = o.id ?? `mp${level.movingPlatforms.length}`;
        const mp = new MovingPlatform(scene, id, o.x, o.y, o.width, o.height, o.to, o.speed, o.wait ?? 0.5, o.startsActive ?? true);
        level.movingPlatforms.push(mp);
        activatables.set(id, mp);
      }
    }
    const resolve = (ids: string[]): Activatable[] =>
      ids.map((id) => {
        const a = activatables.get(id);
        if (!a) throw new Error(`[level ${def.id}] unknown target "${id}"`);
        return a;
      });

    for (const o of def.objects) {
      switch (o.type) {
        case 'biscuit':
          level.biscuits.push(new Biscuit(scene, o.x, o.y, o.hidden));
          break;
        case 'crate':
          level.crates.push(new Crate(scene, o.x, o.y, o.size));
          break;
        case 'lever':
          level.interactables.push(new Lever(scene, o.x, o.y, resolve(o.targets)));
          break;
        case 'digSpot': {
          const spot = new DigSpot(scene, o.x, o.y, (x, y) => {
            if (o.reward === 'none') return;
            const b = new Biscuit(scene, x, y);
            scene.tweens.add({ targets: b, y: y - 60, duration: 350, ease: 'Quad.easeOut', yoyo: true });
            level.biscuits.push(b);
            hooks.onBiscuitSpawned(b);
          });
          level.interactables.push(spot);
          break;
        }
        case 'barkTarget': {
          const bt = new BarkTarget(scene, o.x, o.y, o.radius ?? 220, resolve(o.targets), hooks.requestBark);
          level.barkTargets.push(bt);
          level.interactables.push(bt);
          break;
        }
        case 'narrowPassage': {
          drawTunnel(scene, o.x, o.y, o.width, o.height);
          for (const c of Object.values(CHARACTERS)) {
            const fits = c.body.height < o.height;
            if (fits !== c.abilities.includes('squeeze')) {
              console.warn(`[level ${def.id}] tunnel at x=${o.x} (h=${o.height}): ${c.id} (body h=${c.body.height}) ${fits ? 'FITS but should not' : 'does NOT fit but should'}`);
            }
          }
          break;
        }
        case 'hazard':
          level.hazards.push(new Hazard(scene, o.x, o.y, o.width, o.height));
          break;
        case 'checkpoint':
          level.checkpoints.push(new Checkpoint(scene, o.x, o.y));
          break;
        case 'goal':
          level.goal = new Goal(scene, o.x, o.y, o.width, o.height);
          break;
        case 'sign':
          level.signs.push(new Sign(scene, o.x, o.y, o.text));
          break;
        case 'gate':
        case 'movingPlatform':
          break; // built in the first pass
      }
    }
    return level;
  }

  private static buildPlatform(scene: Phaser.Scene, def: LevelDefinition, p: PlatformDef, level: BuiltLevel): void {
    const k = def.theme.tileset;
    const style = p.style ?? 'ground';
    if (style === 'rock') {
      scene.add.tileSprite(p.x, p.y, p.width, p.height, `${k}_rock`).setOrigin(0, 0).setDepth(DEPTH.platforms);
    } else if (style === 'floating') {
      const g = scene.add.graphics().setDepth(DEPTH.platforms);
      g.fillStyle(def.theme.groundFillDark, 1).fillRoundedRect(p.x + 6, p.y + 6, p.width - 12, p.height + 8, 10);
      scene.add.tileSprite(p.x, p.y, p.width, 24, `${k}_top`).setOrigin(0, 0).setDepth(DEPTH.platforms);
    } else {
      scene.add.tileSprite(p.x, p.y + 10, p.width, p.height - 10, `${k}_fill`).setOrigin(0, 0).setDepth(DEPTH.platforms);
      scene.add.tileSprite(p.x, p.y, p.width, 24, `${k}_top`).setOrigin(0, 0).setDepth(DEPTH.platforms + 1);
    }
    const zone = scene.add.zone(p.x + p.width / 2, p.y + p.height / 2, p.width, p.height);
    if (p.oneWay) {
      level.oneWays.add(zone);
      const b = zone.body as Phaser.Physics.Arcade.StaticBody;
      b.checkCollision.down = false;
      b.checkCollision.left = false;
      b.checkCollision.right = false;
    } else {
      level.solids.add(zone);
    }
  }

  private static buildBackground(scene: Phaser.Scene, def: LevelDefinition, level: BuiltLevel): void {
    const t = def.theme;
    const cam = scene.cameras.main;
    const sky = scene.add.graphics().setScrollFactor(0).setDepth(DEPTH.background);
    const drawSky = () => {
      sky.clear();
      sky.fillGradientStyle(t.skyTop, t.skyTop, t.skyBottom, t.skyBottom, 1);
      sky.fillRect(0, 0, scene.scale.width, scene.scale.height);
    };
    drawSky();
    // Parallax layers are screen-sized tile sprites whose tile offset follows the camera.
    const add = (key: string, y: number, h: number, factor: number) => {
      const obj = scene.add.tileSprite(0, y, cam.width, h, key).setOrigin(0, 0).setScrollFactor(0).setDepth(DEPTH.parallax);
      level.parallax.push({ obj, factor });
    };
    add(`${t.tileset}_cloud`, 40, 70, 0.08);
    const horizon = cam.height * 0.66; // roughly where the ground line sits on screen
    add(`${t.tileset}_hills_far`, horizon - 190, 200, 0.2);
    add(`${t.tileset}_hills_near`, horizon - 140, 160, 0.4);

    // keep the backdrop covering the whole screen when the window / orientation changes
    const onResize = () => {
      drawSky();
      level.parallax.forEach((p) => p.obj.setSize(scene.scale.width, p.obj.height));
    };
    scene.scale.on(Phaser.Scale.Events.RESIZE, onResize);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.scale.off(Phaser.Scale.Events.RESIZE, onResize));
  }
}
