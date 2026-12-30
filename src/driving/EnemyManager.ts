import Phaser from 'phaser';
import { DRIVING } from '../config/driving';
import { FONT, GAME_HEIGHT } from '../config/gameConfig';
import { ROAD, villainFrame } from '../config/road';
import { lightFlash } from '../render/Stage';
import { Sfx } from '../audio/Sfx';
import type { DrivingEnemyDef } from '../levels/types';
import { DRIVE_DEPTH } from './RoadManager';
import type { VehicleController } from './VehicleController';

/** Displayed size of the protesters (the exported cells are 300 px high, for HiDPI screens). */
const SCALE = 0.5;
/** Half width of a protester's hit box (px). */
const HALF_W = 30;
/** Height of a protester (px): the van can fly over one. */
const HEIGHT = 140;

type State = 'idle' | 'walk' | 'scared' | 'blocked' | 'down';

/** One protester on the road. */
export class Protester {
  readonly sprite: Phaser.GameObjects.Sprite;
  state: State;
  /** Knocked over: never collides again. */
  hit = false;
  private x0: number;
  /** Feet line: the bobbing / scared hops always start from it (no drift). */
  private readonly y0: number;
  private timer = 0;
  private bob?: Phaser.Tweens.Tween;
  private shoutTimer: number;

  constructor(private scene: Phaser.Scene, public def: DrivingEnemyDef, y: number, index: number) {
    const V = ROAD.manifest.villain;
    this.x0 = def.x;
    this.y0 = y;
    const pose = def.pose ?? (index % 2 ? 'sign_small' : 'sign_tall');
    this.sprite = scene.add
      .sprite(def.x, y, ROAD.villain, villainFrame(def.kind === 'static' ? pose : 'push'))
      .setOrigin(V.anchor.x, V.anchor.y)
      .setScale(SCALE)
      // never mirrored: their placards would read backwards (drawn facing right)
      .setDepth(DRIVE_DEPTH.enemies + (index % 3) * 0.01);
    this.sprite.setData('pose', pose);
    this.state = def.kind === 'static' ? 'idle' : def.kind === 'pacer' ? 'walk' : 'idle';
    this.shoutTimer = 1 + (index % 4) * 0.7;
    if (this.state === 'idle') this.startBob();
    else this.sprite.play('villain_walk');
  }

  get x(): number {
    return this.sprite.x;
  }

  /** Placard waving / stamping on the spot. */
  private startBob(): void {
    this.bob?.stop();
    this.sprite.setAngle(-2).setY(this.y0);
    this.bob = this.scene.tweens.add({ targets: this.sprite, angle: 2, y: this.y0 - 3, duration: 420 + Math.random() * 120, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  update(dt: number, van: VehicleController): void {
    if (this.hit) return;
    this.timer -= dt;
    const d = this.def;
    switch (this.state) {
      case 'idle':
        // shouts a slogan from time to time (fist up), then back to the placard
        this.shoutTimer -= dt;
        if (this.shoutTimer <= 0) {
          this.shoutTimer = 2.4 + Math.random() * 1.6;
          this.sprite.setFrame(villainFrame('shout'));
          this.scene.time.delayedCall(650, () => !this.hit && this.state === 'idle' && this.sprite.setFrame(villainFrame(this.sprite.getData('pose'))));
        }
        if (d.kind === 'marcher' && this.x - van.front < 950 && this.x > van.x) {
          this.state = 'walk';
          this.bob?.stop();
          this.sprite.setAngle(0);
          this.sprite.play('villain_walk');
        }
        break;
      case 'walk': {
        this.sprite.x += (d.speed ?? 80) * dt; // marching along the road
        if (d.kind === 'marcher' && this.sprite.x - d.x > 700) {
          // far enough: stops and protests on the spot
          this.def = { ...d, kind: 'static' };
          this.resume();
          break;
        }
        // stop-and-go: after `range` px, a pause to shout, then on again
        if (d.kind === 'pacer' && this.sprite.x - this.x0 >= (d.range ?? 150)) {
          this.x0 = this.sprite.x;
          // three legs at most, then he stays put (never wanders into another section)
          if (this.sprite.x - d.x >= 3 * (d.range ?? 150)) this.def = { ...d, kind: 'static' };
          this.state = 'blocked';
          this.timer = 1.3;
          this.sprite.stop().setFrame(villainFrame('shout'));
        }
        break;
      }
      case 'scared':
      case 'blocked':
        if (this.timer <= 0) this.resume();
        break;
    }
  }

  private resume(): void {
    if (this.hit) return;
    this.state = this.def.kind === 'static' ? 'idle' : 'walk';
    if (this.state === 'idle') {
      this.sprite.setFrame(villainFrame(this.sprite.getData('pose')));
      this.startBob();
    } else {
      this.sprite.play('villain_walk');
    }
  }

  /** Horn: jumps out of its skin and freezes a moment. */
  scare(freeze: number): void {
    if (this.hit || this.state === 'scared') return;
    this.state = 'scared';
    this.timer = freeze;
    this.bob?.stop();
    this.sprite.stop().setFrame(villainFrame('push')).setAngle(0).setY(this.y0);
    const y = this.y0;
    this.scene.tweens.add({ targets: this.sprite, y: y - 34, duration: 160, yoyo: true, ease: 'Quad.easeOut', onComplete: () => !this.hit && this.sprite.setY(y) });
    this.mark('!', '#ffe066');
  }

  /** The van was too slow: it stands firm, arm stretched out. */
  block(): void {
    if (this.hit) return;
    this.state = 'blocked';
    this.timer = 0.8;
    this.bob?.stop();
    this.sprite.stop().setFrame(villainFrame('push')).setAngle(0).setY(this.y0);
    this.mark('Hé !', '#ffffff');
  }

  private mark(text: string, color: string): void {
    const t = this.scene.add
      .text(this.sprite.x, this.sprite.y - HEIGHT - 16, text, { fontFamily: FONT, fontSize: '30px', fontStyle: 'bold', color, stroke: '#2b2340', strokeThickness: 6 })
      .setOrigin(0.5)
      .setDepth(DRIVE_DEPTH.effects);
    this.scene.tweens.add({ targets: t, y: t.y - 30, alpha: { from: 1, to: 0 }, duration: 700, delay: 200, onComplete: () => t.destroy() });
  }

  /**
   * Knocked off the road, cartoon style: flies away spinning (no sheet animation
   * for this: the "shout" pose is used), with a comic burst and stars.
   */
  knockOver(vanSpeed: number): void {
    this.hit = true;
    this.state = 'down';
    this.bob?.stop();
    const s = this.sprite;
    this.scene.tweens.killTweensOf(s); // a scared hop must not pull him back down mid-flight
    s.stop().setFrame(villainFrame('shout')).setDepth(DRIVE_DEPTH.effects - 1);
    const vx = vanSpeed * 0.9 + 260;
    const vy = -(560 + vanSpeed * 0.45);
    const spin = Phaser.Math.Between(540, 900) * (Math.random() < 0.5 ? 1 : -1);
    const g = 1700;
    const start = { x: s.x, y: s.y };
    const angle0 = s.angle;
    // ballistic flight driven by elapsed time: same trajectory whatever the frame rate
    this.scene.tweens.addCounter({
      from: 0,
      to: 1.6,
      duration: 1600,
      onUpdate: (tw) => {
        if (!s.active) return;
        const t = tw.getValue() ?? 0;
        s.setPosition(start.x + vx * t, start.y + vy * t + 0.5 * g * t * t - 40 * t);
        s.setAngle(angle0 + spin * t);
        if (s.y > GAME_HEIGHT + HEIGHT * 2) {
          // fell out of the screen: gone
          this.scene.tweens.killTweensOf(s);
          s.destroy();
          tw.stop();
        }
      },
      onComplete: () => s.active && s.destroy(),
    });
    this.scene.tweens.add({ targets: s, scale: SCALE * 0.8, alpha: { from: 1, to: 0 }, duration: 600, delay: 900 });
    this.burst(start.x - 10, start.y - HEIGHT * 0.55);
  }

  private burst(x: number, y: number): void {
    const sc = this.scene;
    lightFlash(sc, x, y, 0xffe9a0, 260, 0.8, 350);
    const words = ['POW !', 'BOING !', 'PAF !', 'BADABOUM !', 'POUF !'];
    const star = sc.add.graphics().setDepth(DRIVE_DEPTH.effects);
    const pts: number[] = [];
    for (let i = 0; i < 20; i++) {
      const r = i % 2 ? 34 : 74;
      const a = (i / 20) * Math.PI * 2;
      pts.push(Math.cos(a) * r * 1.25, Math.sin(a) * r);
    }
    const poly = new Phaser.Geom.Polygon(pts).points;
    star.fillStyle(0xffe066, 1).fillPoints(poly, true);
    star.lineStyle(5, 0x2b2340, 1).strokePoints(poly, true, true);
    star.setPosition(x, y).setScale(0.3);
    const txt = sc.add
      .text(x, y, Phaser.Utils.Array.GetRandom(words), { fontFamily: FONT, fontSize: '30px', fontStyle: 'bold', color: '#e63946', stroke: '#2b2340', strokeThickness: 6 })
      .setOrigin(0.5)
      .setDepth(DRIVE_DEPTH.effects + 1)
      .setScale(0.3)
      .setAngle(Phaser.Math.Between(-12, 12));
    sc.tweens.add({ targets: [star, txt], scale: 1, duration: 180, ease: 'Back.easeOut' });
    sc.tweens.add({ targets: [star, txt], alpha: 0, y: y - 30, duration: 350, delay: 450, onComplete: () => (star.destroy(), txt.destroy()) });
    const p = sc.add.particles(x, y, 'spark', {
      speed: { min: 140, max: 360 },
      lifespan: 600,
      scale: { start: 1.3, end: 0 },
      tint: [0xffe066, 0xffffff, 0x8ecae6],
      emitting: false,
    });
    p.setDepth(DRIVE_DEPTH.effects).explode(16);
    sc.time.delayedCall(800, () => p.destroy());
  }
}

/**
 * Places the protesters of a driving level, updates the ones near the camera and
 * resolves their collisions with the van (each one can be knocked over once).
 */
export class EnemyManager {
  readonly enemies: Protester[] = [];
  knocked = 0;
  /** Called with the protester when it is knocked over. */
  onKnockOver?: (p: Protester) => void;
  /** Called the first time the van was too slow to clear one. */
  onTooSlow?: () => void;
  private tooSlowShown = false;
  private blockCooldown = 0;

  constructor(private scene: Phaser.Scene, defs: DrivingEnemyDef[], private y: number) {
    EnemyManager.registerAnimations(scene);
    defs.forEach((d, i) => this.enemies.push(new Protester(scene, d, y, i)));
  }

  static registerAnimations(scene: Phaser.Scene): void {
    if (scene.anims.exists('villain_walk')) return;
    // walking / marching: the two striding poses of the sheet
    scene.anims.create({ key: 'villain_walk', frames: scene.anims.generateFrameNumbers(ROAD.villain, { frames: [villainFrame('shout'), villainFrame('push')] }), frameRate: 4, repeat: -1 });
  }

  get total(): number {
    return this.enemies.length;
  }

  /** Protesters in front of the van, within `reach` px. */
  ahead(van: VehicleController, reach: number): Protester[] {
    return this.enemies.filter((e) => !e.hit && e.x > van.x && e.x - van.front < reach);
  }

  update(dt: number, van: VehicleController, cam: Phaser.Cameras.Scene2D.Camera): void {
    this.blockCooldown -= dt;
    const left = cam.scrollX - 300;
    const right = cam.scrollX + cam.width + 1200;
    for (const e of this.enemies) {
      if (e.hit || e.x < left || e.x > right) continue;
      e.update(dt, van);
      // collision: front of the van reaches the protester, and the van is not flying over him
      const overlapX = van.front >= e.x - HALF_W && van.body.x <= e.x + HALF_W;
      const overlapY = van.y > this.y - HEIGHT + 10;
      if (!overlapX || !overlapY) continue;
      if (van.speed + 1 >= DRIVING.knockoutSpeed) {
        e.knockOver(van.speed);
        van.impact();
        this.knocked++;
        Sfx.play(this.scene, 'bonk');
        this.scene.cameras.main.shake(90, 0.003);
        this.onKnockOver?.(e);
      } else if (this.blockCooldown <= 0) {
        this.blockCooldown = 0.5;
        van.bounceBack();
        e.block();
        Sfx.play(this.scene, 'land', { volume: 0.5 });
        if (!this.tooSlowShown) {
          this.tooSlowShown = true;
          this.onTooSlow?.();
        }
      }
    }
  }
}
