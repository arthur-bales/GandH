import Phaser from 'phaser';
import type { EndScreenLayout } from '../ui/EndScreen';
import { bus, EV } from '../core/events';
import { DRIVING, KMH } from '../config/driving';
import { FONT, GAME_HEIGHT } from '../config/gameConfig';
import { CHARACTERS, type CharacterId } from '../config/characters';
import { SPRITE_MANIFESTS, animKey, textureKey } from '../config/animations';
import { registerCharacterAnimations } from '../characters/animationRegistry';
import { DRIVING_LEVELS, sceneForLevel } from '../levels';
import type { DrivingLevelDefinition } from '../levels/types';
import { Biscuit } from '../objects/Biscuit';
import { CollectibleSystem } from '../systems/CollectibleSystem';
import { Progress } from '../core/Progress';
import { Music } from '../audio/Music';
import { Sfx } from '../audio/Sfx';
import { RoadManager, ROAD_LAYOUT, DRIVE_DEPTH } from '../driving/RoadManager';
import { VehicleController } from '../driving/VehicleController';
import { EnemyManager } from '../driving/EnemyManager';
import { ObstacleManager } from '../driving/ObstacleManager';
import { CheckpointManager } from '../driving/CheckpointManager';
import { BalanceGauge } from '../driving/BalanceGauge';
import { DrivingInput, NO_DRIVE, VirtualPedals } from '../driving/DrivingInput';
import { EngineSound } from '../driving/EngineSound';
import { Fx } from '../utils/Fx';
import { dressRoad } from '../render/road';
import { hitStop, isFrozen } from '../utils/hitStop';

const MAX_DT = 1 / 30;

export interface DriveResult {
  collected: number;
  total: number;
  time: number;
  knocked: number;
  enemies: number;
  flashed: number;
  crashes: number;
  title: string;
  lines: string[];
  next?: string;
  /** Full-screen end picture and where its stats / buttons go. */
  image?: string;
  layout?: EndScreenLayout;
  /** Comic page about the next level, shown on "Niveau suivant". */
  nextIntro?: string;
}

/** crash = the van lies on the road, about to start again from the last checkpoint. */
type Phase = 'intro' | 'drive' | 'crash' | 'arrival' | 'done';

/**
 * A driving level (level 3: the road home). The van is the player; the scene
 * wires the reusable driving systems together (road, vehicle, protesters,
 * biscuits) and runs the story beats (departure dialog, hints, arrival at the house).
 * Independent from GameScene: the platformer engine is not involved.
 */
export class DriveScene extends Phaser.Scene {
  def!: DrivingLevelDefinition;
  road!: RoadManager;
  van!: VehicleController;
  enemies!: EnemyManager;
  collectibles!: CollectibleSystem;
  obstacles!: ObstacleManager;
  checkpoints!: CheckpointManager;
  private gauge!: BalanceGauge;
  private input2!: DrivingInput;
  private engine!: EngineSound;
  private speedLines!: Phaser.GameObjects.Graphics;
  private streaks: { x: number; y: number; len: number; v: number }[] = [];
  phase: Phase = 'intro';
  private levelId = '';
  private fx!: Fx;
  private hitStopRest = 0;
  private hornCooldown = 0;
  private hintsShown = new Set<number>();
  private zoneFlashed = new Set<number>();
  private currentLimit: number | null = null;
  flashed = 0;
  crashes = 0;
  /** Game time spent in this level (s), as the simulation sees it. */
  simTime = 0;
  private introTimers: Phaser.Time.TimerEvent[] = [];
  /** Shown once per level start (not again when the HUD is rebuilt). */
  introShown = false;
  /** End-of-level result once announced (the HUD shows it again if it is rebuilt, e.g. on rotation). */
  result?: DriveResult;

  constructor() {
    super('Drive');
  }

  init(data: { levelId?: string }): void {
    this.levelId = data.levelId ?? 'road3';
    this.phase = 'intro';
    this.hornCooldown = 0;
    this.hintsShown = new Set();
    this.zoneFlashed = new Set();
    this.currentLimit = null;
    this.flashed = 0;
    this.crashes = 0;
    this.simTime = 0;
    this.hitStopRest = 0;
    this.introTimers = [];
    this.introShown = false;
    this.streaks = [];
    this.result = undefined;
  }

  create(): void {
    const def = DRIVING_LEVELS[this.levelId];
    if (!def) throw new Error(`Unknown driving level "${this.levelId}"`);
    this.def = def;
    this.cameras.main.fadeIn(400, 43, 35, 64);
    Music.playLevel(this, this.levelId);
    this.cameras.main.setBounds(0, 0, def.width, GAME_HEIGHT);
    this.cameras.main.setRoundPixels(true);

    this.road = new RoadManager(this, def);
    this.van = new VehicleController(this, def.startX, this.road);
    this.enemies = new EnemyManager(this, def.enemies, ROAD_LAYOUT.laneY + 2);
    this.obstacles = new ObstacleManager(this, def.obstacles);
    this.checkpoints = new CheckpointManager(this, def.checkpoints, def.startX);
    this.gauge = new BalanceGauge(this);
    const biscuits = def.biscuits.map((b) => new Biscuit(this, b.x, ROAD_LAYOUT.laneY - (b.lift ?? this.road.rise(b.x) + (b.h ?? 70))).setDepth(DRIVE_DEPTH.biscuits));
    this.collectibles = new CollectibleSystem(biscuits, biscuits.length);
    this.input2 = new DrivingInput(this);
    this.engine = new EngineSound(this);
    this.speedLines = this.add.graphics().setScrollFactor(0).setDepth(DRIVE_DEPTH.effects + 5);

    this.fx = new Fx(this, DRIVE_DEPTH.effects - 2);
    this.enemies.onKnockOver = () => {
      bus.emit(EV.knockedChanged, this.enemies.knocked, this.enemies.total);
      // (only the first of a group: a stop on each one would feel like stuttering)
      if (this.hitStopRest <= 0) hitStop(this, 45);
      this.hitStopRest = 0.6;
    };
    this.enemies.onTooSlow = () => bus.emit(EV.toast, "Trop lent ! Prends de l'élan !");

    this.van.onLanding = (tilt) => this.landed(tilt);

    dressRoad(this, this.road, this.van, this.enemies, biscuits);

    this.cameras.main.scrollX = this.cameraTarget();
    this.road.update(this.cameras.main, 0);

    const onResize = (size: Phaser.Structs.Size) => this.road.resize(size.width);
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, onResize);
      VirtualPedals.reset();
    });

    VirtualPedals.reset();
    if (this.scene.isActive('DriveUI')) this.scene.stop('DriveUI');
    this.scene.launch('DriveUI');
    bus.emit(EV.levelReady, def.name);
    bus.emit(EV.biscuitsChanged, 0, this.collectibles.total);
    bus.emit(EV.knockedChanged, 0, this.enemies.total);
    this.playIntro();
  }

  // ------------------------------------------------------------------ story
  /** Departure: Georges and Harley speak, the controls are shown, then the player drives. */
  private playIntro(): void {
    this.introShown = true;
    const lines = this.def.story.dialog;
    let t = 700;
    lines.forEach((l) => {
      this.introTimers.push(
        this.time.delayedCall(t, () => {
          bus.emit(EV.dialog, l.who, l.text);
          if (l.who === 'dog') Sfx.play(this, 'bark');
        }),
      );
      t += l.who === 'dog' ? 1500 : 2600;
    });
    this.introTimers.push(this.time.delayedCall(t, () => this.startDriving()));
  }

  /** Hands the wheel to the player (end of the intro, or skipped with the throttle). */
  private startDriving(): void {
    if (this.phase !== 'intro') return;
    this.introTimers.forEach((e) => e.remove());
    this.phase = 'drive';
    this.van.controlsEnabled = true;
    bus.emit(EV.dialog, null, '');
    bus.emit(EV.driveControls, true);
    Sfx.play(this, 'engine', { volume: 0.6 });
  }

  // ------------------------------------------------------------------ frame
  update(_time: number, delta: number): void {
    if (isFrozen(this)) return; // hit stop (the keys pressed meanwhile are read on the next frame)
    const dt = Math.min(delta / 1000, MAX_DT);
    this.hitStopRest -= dt;
    this.simTime += dt; // (a slow machine plays in slow motion: dt is capped)
    const input = this.phase === 'drive' ? this.input2.read() : (this.input2.read(), NO_DRIVE);
    const raw = this.phase === 'intro' ? this.input2.anyKeyDown || VirtualPedals.throttle : false;
    if (raw && this.simTime > 1.2) this.startDriving();

    if (input.hornPressed) this.honk();
    this.hornCooldown -= dt;
    if (this.phase === 'drive' && input.throttle && this.van.speed > 60) bus.emit(EV.driveControls, false);

    this.van.update(input, dt);
    if (this.phase === 'drive' && this.obstacles.hits(this.van)) this.crash('Il fallait sauter plus loin !', true);
    this.gauge.update(this.van);
    if (this.phase !== 'crash') {
      this.enemies.update(dt, this.van, this.cameras.main);
      this.collectibles.update([this.van]);
      this.checkpoints.update(this.van.x);
    }
    this.updateHints();
    this.updateSpeedZones();
    this.updateCamera(dt);
    this.road.update(this.cameras.main, dt);
    this.drawSpeedLines(dt);
    this.engine.update(this.van.speed / DRIVING.vehicle.maxSpeed, this.van.throttle, this.phase !== 'done' || this.van.speed > 5);

    if (this.phase === 'drive' && this.van.x >= this.def.arrivalX) this.arrive();
  }

  // ------------------------------------------------------------------ jumps
  /** End of a jump: perfectly flat = a boost, too tilted = an accident. */
  private landed(tilt: number): void {
    if (this.phase !== 'drive') return;
    if (tilt > DRIVING.trial.crashAngle) {
      this.crash(this.van.angle < 0 ? 'Trop cabré ! Lâche le gaz en l’air !' : 'Trop piqué du nez ! Lâche le frein en l’air !');
    } else if (tilt <= DRIVING.trial.perfectAngle) {
      this.van.boost();
      this.fx.sparkle(this.van.x, this.van.y - 10, 14);
      Sfx.play(this, 'checkpoint', { volume: 0.8 });
      this.shout('PARFAIT !', '#95d5b2');
    }
  }

  /** Accident: a few biscuits lost, then back to the last checkpoint. */
  private crash(advice: string, thrownBack = false): void {
    this.phase = 'crash';
    this.crashes++;
    this.van.crash(thrownBack);
    this.cameras.main.shake(260, 0.01);
    Sfx.play(this, 'thud');
    Sfx.play(this, 'bonk', { pitch: 0.75 });
    hitStop(this, 90);
    this.fx.dust(this.van.front - 30, this.van.y - 20, 14, thrownBack ? -160 : 90);
    this.shout('CRAC !', '#ff6b6b');
    const lost = this.collectibles.lose(DRIVING.trial.crashFine);
    bus.emit(EV.toast, lost > 0 ? `${advice}\n−${lost} ${lost > 1 ? 'petits gâteaux' : 'petit gâteau'}` : advice);
    this.time.delayedCall(DRIVING.trial.respawnDelay, () => {
      this.van.respawn(this.checkpoints.respawnX);
      this.phase = 'drive';
      this.cameras.main.scrollX = this.cameraTarget();
      this.cameras.main.fadeIn(300, 43, 35, 64);
    });
  }

  /** Big word popping above the van. */
  private shout(text: string, color: string): void {
    const t = this.add
      .text(this.van.x, this.van.y - 190, text, { fontFamily: FONT, fontSize: '38px', fontStyle: 'bold', color, stroke: '#2b2340', strokeThickness: 8 })
      .setOrigin(0.5)
      .setDepth(DRIVE_DEPTH.effects);
    this.tweens.add({ targets: t, x: t.x + 90, y: t.y - 40, alpha: { from: 1, to: 0 }, duration: 900, delay: 150, onComplete: () => t.destroy() });
  }

  private cameraTarget(): number {
    const C = DRIVING.camera;
    const t = Phaser.Math.Clamp(this.van.speed / DRIVING.vehicle.maxSpeed, 0, 1);
    const anchor = Phaser.Math.Linear(C.anchorSlow, C.anchorFast, t);
    const cam = this.cameras.main;
    // arrival: frame the van and the house together
    const focus = this.phase === 'arrival' || this.phase === 'done' ? Phaser.Math.Linear(this.van.x, this.road.house.x, 0.45) - cam.width * 0.5 : this.van.x - cam.width * anchor;
    return Phaser.Math.Clamp(focus, 0, this.def.width - cam.width);
  }

  private updateCamera(dt: number): void {
    const cam = this.cameras.main;
    const k = 1 - Math.exp(-DRIVING.camera.lerp * dt);
    cam.scrollX += (this.cameraTarget() - cam.scrollX) * k;
  }

  /** White streaks across the screen at high speed. */
  private drawSpeedLines(dt: number): void {
    const g = this.speedLines;
    g.clear();
    const t = (this.van.speed / DRIVING.vehicle.maxSpeed - 0.55) / 0.45;
    if (t <= 0 && this.streaks.length === 0) return;
    const W = this.scale.width;
    if (t > 0 && Math.random() < t * 0.9) this.streaks.push({ x: W + 20, y: Phaser.Math.Between(60, 470), len: Phaser.Math.Between(60, 180), v: Phaser.Math.Between(1500, 2600) });
    g.lineStyle(2, 0xffffff, 0.35 * Math.max(0.2, t));
    let n = 0;
    for (const s of this.streaks) {
      s.x -= s.v * dt;
      if (s.x + s.len <= 0) continue; // off screen: dropped (compacted in place, no new array each frame)
      g.lineBetween(s.x, s.y, s.x + s.len, s.y);
      this.streaks[n++] = s;
    }
    this.streaks.length = n;
  }

  private updateHints(): void {
    this.def.hints.forEach((h, i) => {
      if (this.hintsShown.has(i) || this.van.x < h.x || this.phase !== 'drive') return;
      this.hintsShown.add(i);
      bus.emit(EV.toast, h.text);
    });
  }

  /** Speed cameras: over the limit inside a zone = flashed once, the fine costs biscuits. */
  private updateSpeedZones(): void {
    let limit: number | null = null;
    this.def.speedZones.forEach((z, i) => {
      if (this.van.x < z.x0 || this.van.x > z.x1) return;
      limit = z.limit;
      if (this.phase !== 'drive' || this.zoneFlashed.has(i) || KMH(this.van.speed) <= z.limit + 2) return;
      this.zoneFlashed.add(i);
      this.flashed++;
      this.cameras.main.flash(260, 255, 255, 255);
      Sfx.play(this, 'flash');
      const lost = this.collectibles.lose(z.fine);
      bus.emit(EV.toast, lost > 0 ? `Flashé ! Amende : −${lost} ${lost > 1 ? 'petits gâteaux' : 'petit gâteau'}` : 'Flashé ! (pas de petit gâteau à payer…)');
    });
    if (limit !== this.currentLimit) {
      this.currentLimit = limit;
      bus.emit(EV.speedLimit, limit);
    }
  }

  /** Horn (Space / button): protesters right in front jump and freeze; Harley joins in. */
  private honk(): void {
    if (this.hornCooldown > 0 || this.phase !== 'drive') return;
    this.hornCooldown = DRIVING.horn.cooldown;
    Sfx.play(this, 'honk');
    this.time.delayedCall(260, () => Sfx.play(this, 'bark'));
    const t = this.add
      .text(this.van.front + 20, this.van.y - 150, 'TUUT ! TUUT !', { fontFamily: FONT, fontSize: '26px', fontStyle: 'bold', color: '#ffe066', stroke: '#2b2340', strokeThickness: 6 })
      .setOrigin(0.5)
      .setDepth(DRIVE_DEPTH.effects);
    this.tweens.add({ targets: t, x: t.x + 60, y: t.y - 20, alpha: 0, scale: 1.2, duration: 800, onComplete: () => t.destroy() });
    for (const e of this.enemies.ahead(this.van, DRIVING.horn.reach)) e.scare(DRIVING.horn.freeze);
  }

  // ------------------------------------------------------------------ arrival
  private arrive(): void {
    this.phase = 'arrival';
    bus.emit(EV.driveControls, false);
    bus.emit(EV.speedLimit, null);
    VirtualPedals.reset();
    this.van.driveTo(this.def.house.stopX, () => this.atHome());
  }

  /** The van has stopped in front of the house: Georges and Harley get out and go in. */
  private atHome(): void {
    this.phase = 'done';
    const time = this.simTime;
    this.time.delayedCall(500, () => Sfx.play(this, 'victory', { volume: 0.8 }));
    const def = this.def;
    Progress.complete(def.id, { biscuits: this.collectibles.collected, total: this.collectibles.total, time, enemies: this.enemies.knocked }, def.next);
    bus.emit(EV.toast, def.story.outroTitle);
    Sfx.play(this, 'door');
    const door = this.road.door;
    const vw = this.van.displayWidth;
    const out: [CharacterId, number, number][] = [
      ['human', this.van.x + vw * 0.22, 0],
      ['dog', this.van.x - vw * 0.05, 350],
    ];
    for (const [id, x, delay] of out) {
      const tex = textureKey(id, 'run');
      if (!this.textures.exists(tex)) continue; // assets missing: the van alone arrives
      registerCharacterAnimations(this, id);
      const m = SPRITE_MANIFESTS[id];
      const sc = CHARACTERS[id].displayScale;
      const c = this.add.sprite(x, ROAD_LAYOUT.laneY - 2, textureKey(id, 'idle'), 0).setOrigin(m.anchor.x, m.anchor.y).setScale(sc).setDepth(DRIVE_DEPTH.vehicle + 1).setAlpha(0);
      this.time.delayedCall(500 + delay, () => {
        c.setAlpha(1).play(animKey(id, 'run'));
        c.setFlipX(door.x < c.x);
        this.tweens.add({
          targets: c,
          x: door.x + (id === 'dog' ? 26 : -18),
          y: door.y,
          scale: sc * 0.9,
          duration: Math.max(700, Math.abs(door.x - c.x) * 3.2),
          ease: 'Sine.easeInOut',
          onComplete: () => {
            c.play(animKey(id, 'idle'));
            if (id === 'dog') Sfx.play(this, 'bark');
            this.hearts(door.x, door.y - 120);
            this.tweens.add({ targets: c, alpha: 0, duration: 500, delay: 700 });
          },
        });
      });
    }
    const result: DriveResult = {
      collected: this.collectibles.collected,
      total: this.collectibles.total,
      time,
      knocked: this.enemies.knocked,
      enemies: this.enemies.total,
      flashed: this.flashed,
      crashes: this.crashes,
      title: def.story.outroTitle,
      lines: def.story.outro,
      next: def.next,
      image: def.story.outroImage,
      layout: def.story.outroLayout,
      nextIntro: def.story.nextIntroImage,
    };
    this.time.delayedCall(3600, () => {
      this.result = result;
      bus.emit(EV.levelComplete, result);
    });
  }

  private hearts(x: number, y: number): void {
    for (let i = 0; i < 6; i++) {
      const h = this.add.text(x + Phaser.Math.Between(-50, 50), y, '❤', { fontSize: `${Phaser.Math.Between(20, 32)}px`, color: '#ef476f' }).setOrigin(0.5).setDepth(DRIVE_DEPTH.effects);
      this.tweens.add({ targets: h, y: h.y - Phaser.Math.Between(70, 140), alpha: 0, duration: 1300, delay: i * 110, ease: 'Cubic.easeOut', onComplete: () => h.destroy() });
    }
  }

  // ------------------------------------------------------------------ flow
  restartLevel(): void {
    this.scene.restart({ levelId: this.levelId });
  }

  /** "Niveau suivant": a platformer level, another driving level, a boss fight, or not there yet. */
  startLevel(id: string): boolean {
    const target = sceneForLevel(id);
    if (!target) return false;
    if (target === 'Drive') {
      this.scene.restart({ levelId: id });
      return true;
    }
    this.scene.stop('DriveUI');
    this.scene.start(target, { levelId: id });
    return true;
  }
}
