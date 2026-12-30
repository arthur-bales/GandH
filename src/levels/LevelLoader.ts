import Phaser from 'phaser';
import { DEPTH } from '../config/gameConfig';
import { CHARACTERS } from '../config/characters';
import { generateThemeTextures } from '../utils/ProvisionalTextures';
import type { DecorDef, HintDone, LevelDefinition, PlatformDef } from './types';
import { Biscuit } from '../objects/Biscuit';
import { Crate } from '../objects/Crate';
import { Gate } from '../objects/Gate';
import { Lever } from '../objects/Lever';
import { MovingPlatform } from '../objects/MovingPlatform';
import { DigSpot } from '../objects/DigSpot';
import { BarkTarget } from '../objects/BarkTarget';
import { Checkpoint, Goal, Hazard, Hint, PressurePlate, Sign, drawTunnel } from '../objects/Props';
import { BouncePad } from '../objects/BouncePad';
import { DECOR_SETS, propInfo } from '../config/forest';
import type { Activatable, Interactable } from '../objects/types';
import type { Character } from '../characters/Character';
import { Foliage } from '../objects/Foliage';
import { softShadow } from '../render/textures';
import { StaticCuller } from '../utils/StaticCuller';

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
  bouncePads: BouncePad[];
  plates: PressurePlate[];
  hints: { hint: Hint; done?: HintDone; after?: HintDone }[];
  /** Vehicle waiting at the exit (see LevelDefinition.exitVehicle). */
  vehicle: Phaser.GameObjects.Image | null;
  /** Called every frame with the camera (illustrated backdrop parallax). */
  onCamera: ((cam: Phaser.Cameras.Scene2D.Camera) => void)[];
  /** Bushes, grass… that rustle when a character runs through them. */
  plants: Foliage[];
  /** Every decor sprite with its definition (lighting, breeze). */
  decor: { def: DecorDef; img: Phaser.GameObjects.Image }[];
  /** Static terrain and decor, hidden while off screen. */
  culler: StaticCuller;
}

/** Display size of one terrain tile in world pixels. */
export const TILE = 64;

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
      bouncePads: [],
      plates: [],
      hints: [],
      vehicle: null,
      plants: [],
      decor: [],
      onCamera: [],
      culler: new StaticCuller(),
    };
    const skin = (name?: string) => LevelLoader.skin(def, name);

    LevelLoader.buildBackground(scene, def, level);
    def.platforms.forEach((p, i) => LevelLoader.buildPlatform(scene, def, p, level, i));
    def.decor?.forEach((d) => LevelLoader.buildDecor(scene, def, d, level));
    const v = def.exitVehicle;
    if (v && scene.textures.exists(v.key)) {
      // drawn as is (no decor tint): it is the family's own van
      level.vehicle = scene.add.image(v.x, v.y + 4, v.key).setOrigin(0.5, 1).setScale(v.scale).setFlipX(!!v.flipX).setDepth(DEPTH.objects - 1);
      const shadow = softShadow(scene, v.x, v.y + 2, level.vehicle.displayWidth * 0.95, 26, 0.62).setDepth(DEPTH.objects - 2);
      level.vehicle.setData('shadow', shadow);
    }

    const activatables = new Map<string, Activatable>();
    // first pass: things that can be targeted
    for (const o of def.objects) {
      if (o.type === 'gate') {
        const g = new Gate(scene, o.id, o.x, o.y, o.width, o.height, skin(o.skin), o.tile);
        level.gates.push(g);
        activatables.set(o.id, g);
      } else if (o.type === 'movingPlatform') {
        const id = o.id ?? `mp${level.movingPlatforms.length}`;
        const sk = skin(o.sprite);
        const spr = sk ? { key: sk, surface: propInfo(sk)?.surface ?? 0 } : undefined;
        const mp = new MovingPlatform(scene, id, o.x, o.y, o.width, o.height, o.to, o.speed, o.wait ?? 0.5, o.startsActive ?? true, spr);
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
          level.crates.push(new Crate(scene, o.x, o.y, o.size, skin(o.skin), o.stopX));
          break;
        case 'lever':
          level.interactables.push(new Lever(scene, o.x, o.y, resolve(o.targets), o.skin));
          break;
        case 'digSpot': {
          const spot = new DigSpot(scene, o.x, o.y, (x, y) => {
            if (o.reward === 'none') return;
            const b = new Biscuit(scene, x, y);
            b.popOut();
            level.biscuits.push(b);
            hooks.onBiscuitSpawned(b);
          });
          level.interactables.push(spot);
          break;
        }
        case 'barkTarget': {
          const bt = new BarkTarget(scene, o.x, o.y, o.radius ?? 220, resolve(o.targets), hooks.requestBark, skin(o.skin));
          level.barkTargets.push(bt);
          level.interactables.push(bt);
          break;
        }
        case 'narrowPassage': {
          drawTunnel(scene, o.x, o.y, o.width, o.height, o.style);
          for (const c of Object.values(CHARACTERS)) {
            const fits = c.body.height < o.height;
            if (fits !== c.abilities.includes('squeeze')) {
              console.warn(`[level ${def.id}] tunnel at x=${o.x} (h=${o.height}): ${c.id} (body h=${c.body.height}) ${fits ? 'FITS but should not' : 'does NOT fit but should'}`);
            }
          }
          break;
        }
        case 'hazard':
          level.hazards.push(new Hazard(scene, o.x, o.y, o.width, o.height, skin(o.skin)));
          break;
        case 'checkpoint':
          level.checkpoints.push(new Checkpoint(scene, o.x, o.y, skin(o.skin)));
          break;
        case 'goal':
          level.goal = new Goal(scene, o.x, o.y, o.width, o.height, o.hidden);
          break;
        case 'sign':
          level.signs.push(new Sign(scene, o.x, o.y, o.text, skin(o.skin)));
          break;
        case 'bouncePad': {
          const sk = skin(o.skin);
          level.bouncePads.push(new BouncePad(scene, o.x, o.y, o.height, sk, sk ? propInfo(sk)?.surface ?? 0 : 0, o.scale));
          break;
        }
        case 'pressurePlate': {
          const targets = resolve(o.targets).map((t) => (t instanceof Gate ? t : { setHeld: (on: boolean) => t.setActivated(on) }));
          level.plates.push(new PressurePlate(scene, o.x, o.y, targets));
          break;
        }
        case 'hint': {
          const touch = scene.sys.game.device.input.touch;
          const text = o.text
            .replace('{switch}', touch ? 'le bouton CHANGER' : 'TAB')
            .replace('{interact}', touch ? 'le bouton action' : 'E')
            .replace('{bark}', touch ? 'le bouton aboyer' : 'B')
            .replace('{sniff}', touch ? 'le bouton renifler' : 'R');
          const hint = new Hint(scene, o.x, o.y, text, o.for, o.range);
          hint.armed = !o.after;
          level.hints.push({ hint, done: o.done, after: o.after });
          break;
        }
        case 'gate':
        case 'movingPlatform':
          break; // built in the first pass
      }
    }
    return level;
  }

  private static buildPlatform(scene: Phaser.Scene, def: LevelDefinition, p: PlatformDef, level: BuiltLevel, index: number): void {
    const k = def.theme.tileset;
    const style = p.style ?? 'ground';
    const sprite = LevelLoader.skin(def, p.sprite);
    const cull = level.culler;
    if (sprite) {
      cull.add(LevelLoader.drawSpritePlatform(scene, p, sprite));
    } else if (def.theme.tiles && style !== 'floating') {
      LevelLoader.drawTiles(scene, def.theme.tiles, p, DEPTH.platforms + index * 0.01).forEach((img) => cull.add(img));
    } else if (style === 'rock') {
      cull.add(scene.add.tileSprite(p.x, p.y, p.width, p.height, `${k}_rock`).setOrigin(0, 0).setDepth(DEPTH.platforms));
    } else if (style === 'floating') {
      const g = scene.add.graphics().setDepth(DEPTH.platforms);
      g.fillStyle(def.theme.groundFillDark, 1).fillRoundedRect(p.x + 6, p.y + 6, p.width - 12, p.height + 8, 10);
      cull.add(scene.add.tileSprite(p.x, p.y, p.width, 24, `${k}_top`).setOrigin(0, 0).setDepth(DEPTH.platforms));
    } else {
      cull.add(scene.add.tileSprite(p.x, p.y + 10, p.width, p.height - 10, `${k}_fill`).setOrigin(0, 0).setDepth(DEPTH.platforms));
      cull.add(scene.add.tileSprite(p.x, p.y, p.width, 24, `${k}_top`).setOrigin(0, 0).setDepth(DEPTH.platforms + 1));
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

  /** Texture key of a theme prop (`skin` names are relative to the theme's prop set). */
  static skin(def: LevelDefinition, name?: string): string | undefined {
    if (!name) return undefined;
    return def.theme.propPrefix ? def.theme.propPrefix + name : name;
  }

  /**
   * Terrain made of tiles: grass row on top, then dirt, then deep dirt, with
   * dedicated left / right edge tiles. The grass overhangs the walkable line so
   * the characters' feet sink a little into it.
   */
  private static drawTiles(scene: Phaser.Scene, atlas: string, p: PlatformDef, depth: number): Phaser.GameObjects.Image[] {
    const set = DECOR_SETS[atlas];
    const f = set.tiles.frames;
    const s = TILE / set.tiles.tileSize;
    const lift = Math.round(set.tiles.surface * TILE) - 6;
    const cols = Math.max(1, Math.round(p.width / TILE));
    const rows = Math.max(1, Math.ceil((p.height + lift) / TILE));
    const tw = p.width / cols; // stretch slightly when the width is not a multiple of TILE
    const variantsOf = new Map<string, string[]>();
    const pick = (row: number, col: number): number => {
      const edge = cols === 1 ? '' : col === 0 ? 'l' : col === cols - 1 ? 'r' : '';
      const band = row === 0 ? 'top' : row === 1 ? 'mid' : 'deep';
      if (edge) return f[`${band}_${edge}`];
      let variants = variantsOf.get(band);
      if (!variants) variantsOf.set(band, (variants = Object.keys(f).filter((n) => n.startsWith(`${band}_m`))));
      // deterministic pseudo-random variant so the ground doesn't look repetitive
      const h = Math.abs(Math.sin((p.x / TILE + col) * 12.9898 + row * 78.233) * 43758.5453) % 1;
      return f[variants[Math.floor(h * variants.length)]];
    };
    const total = p.height + lift;
    const images: Phaser.GameObjects.Image[] = [];
    for (let r = 0; r < rows; r++) {
      // the last row is cropped so suspended blocks (cliffs) end exactly on their rectangle
      const remaining = Math.min(TILE, total - r * TILE);
      for (let c = 0; c < cols; c++) {
        const img = scene.add
          .image(p.x + c * tw, p.y - lift + r * TILE, atlas, pick(r, c))
          .setOrigin(0, 0)
          .setScale((tw / TILE) * s * 1.01, s * 1.01)
          .setDepth(depth + (r === 0 ? 0.005 : 0));
        if (remaining < TILE) img.setCrop(0, 0, set.tiles.tileSize, remaining / s);
        images.push(img);
      }
    }
    return images;
  }

  /** A decor sprite (island, log, stone…) stretched over the platform, top on the walkable line. */
  private static drawSpritePlatform(scene: Phaser.Scene, p: PlatformDef, key: string): Phaser.GameObjects.Image {
    const info = propInfo(key);
    const img = scene.add.image(p.x + p.width / 2, p.y, key).setDepth(DEPTH.platforms);
    const sc = (p.width * 1.12) / img.width;
    img.setScale(sc);
    const surface = info?.surface ?? 0;
    img.setOrigin(0.5, surface + 6 / img.displayHeight);
    return img;
  }

  private static buildDecor(scene: Phaser.Scene, def: LevelDefinition, d: DecorDef, level: BuiltLevel): void {
    // theme prop first, then any texture key as is (generated textures…)
    let key = LevelLoader.skin(def, d.key)!;
    if (!scene.textures.exists(key)) key = d.key;
    if (!scene.textures.exists(key)) {
      console.warn(`[level ${def.id}] decor texture "${key}" missing`);
      return;
    }
    const depth = d.layer === 'back' ? DEPTH.platforms - 5 : d.layer === 'front' ? DEPTH.foreground : DEPTH.objects - 3;
    // trees get planted: their root tips would otherwise float on the grass line
    const sink = (d.sink ?? (d.key.startsWith('tree_') ? (d.key === 'tree_small' ? 14 : 30) : 0)) * (d.scale ?? 1);
    const img = scene.add
      .image(d.x, d.y + (d.anchor === 'top' ? 0 : sink), key)
      .setOrigin(0.5, d.anchor === 'top' ? 0 : 1)
      .setScale(d.scale ?? 1, d.scaleY ?? d.scale ?? 1)
      .setFlipX(!!d.flipX)
      .setDepth(depth)
      .setAlpha(d.alpha ?? 1);
    // decor is dimmed (more for the back layer) so it never competes with interactive objects
    const dim = d.layer === 'back' ? 0x8e8aa6 : d.layer === 'front' ? 0xc4c2d0 : 0xb8b6c8;
    img.setTint(d.tint ?? dim);
    if (d.blend === 'add') img.setBlendMode(Phaser.BlendModes.ADD);
    if (d.sway) {
      scene.tweens.add({ targets: img, angle: { from: -2, to: 2 }, duration: 1800 + ((d.x * 7) % 900), yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    level.culler.add(img);
    level.decor.push({ def: d, img });
    if (Foliage.KEYS.has(d.key) && !d.sway) level.plants.push(new Foliage(scene, img));
  }

  private static buildBackground(scene: Phaser.Scene, def: LevelDefinition, level: BuiltLevel): void {
    const t = def.theme;
    const cam = scene.cameras.main;
    if (t.backdrop && scene.textures.exists(t.backdrop)) {
      LevelLoader.buildBackdrop(scene, def, t.backdrop, level);
      return;
    }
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

  /**
   * Illustrated backdrop: one picture fixed to the screen, scaled to cover it
   * with some margin, sliding slowly (parallax) as the camera crosses the level.
   */
  private static buildBackdrop(scene: Phaser.Scene, def: LevelDefinition, key: string, level: BuiltLevel): void {
    // darkened so the playable layer (terrain, objects, characters) stands out
    const img = scene.add.image(0, 0, key).setOrigin(0, 0).setScrollFactor(0).setDepth(DEPTH.background).setTint(0x6c6884);
    const fit = () => {
      const { width: W, height: H } = scene.scale;
      img.setScale(Math.max((W * 1.35) / img.width, (H * 1.12) / img.height));
    };
    fit();
    level.onCamera.push((cam) => {
      const v = cam.worldView; // visible world rectangle (accounts for the zoom)
      const maxX = Math.max(1, def.width - v.width);
      const maxY = Math.max(1, def.height - v.height);
      img.x = -(img.displayWidth - cam.width) * Phaser.Math.Clamp(v.x / maxX, 0, 1);
      img.y = -(img.displayHeight - cam.height) * Phaser.Math.Clamp(v.y / maxY, 0, 1);
    });
    scene.scale.on(Phaser.Scale.Events.RESIZE, fit);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.scale.off(Phaser.Scale.Events.RESIZE, fit));
  }
}
