import Phaser from 'phaser';
import { DEBUG } from '../config/gameConfig';
import { bus, EV } from '../core/events';
import { InputManager, NO_INPUT } from '../input/InputManager';
import { VirtualInput } from '../input/VirtualInput';
import { LEVELS } from '../levels';
import { LevelLoader, type BuiltLevel } from '../levels/LevelLoader';
import { Human } from '../characters/Human';
import { Dog } from '../characters/Dog';
import type { Character } from '../characters/Character';
import { CharacterManager } from '../systems/CharacterManager';
import { CameraController } from '../systems/CameraController';
import { CollectibleSystem } from '../systems/CollectibleSystem';
import { InteractionSystem } from '../systems/InteractionSystem';
import type { Crate } from '../objects/Crate';

const MAX_DT = 1 / 30;

export class GameScene extends Phaser.Scene {
  level!: BuiltLevel;
  chars!: CharacterManager;
  private input2!: InputManager;
  collectibles!: CollectibleSystem;
  private interactions!: InteractionSystem;
  private respawn = new Map<Character, { x: number; y: number }>();
  private finished = false;
  private startTime = 0;
  private levelId = '';

  constructor() {
    super('Game');
  }

  init(data: { levelId?: string }): void {
    this.levelId = data.levelId ?? Object.keys(LEVELS)[0];
    this.finished = false;
    this.respawn.clear();
  }

  create(): void {
    const def = LEVELS[this.levelId];
    if (!def) throw new Error(`Unknown level "${this.levelId}"`);

    // Per-body gravity is used (each character has its own), so world gravity is 0.
    this.physics.world.gravity.y = 0;
    this.physics.world.setBounds(0, 0, def.width, def.height + 400);
    this.physics.world.setBoundsCollision(true, true, false, false);
    this.physics.world.drawDebug = DEBUG.physics;
    this.physics.world.debugGraphic?.setVisible(DEBUG.physics);

    this.level = LevelLoader.build(this, def, {
      onBiscuitSpawned: () => {},
      requestBark: (c) => this.interactions.bark(c),
    });

    const human = new Human(this, def.spawns.human.x, def.spawns.human.y);
    const dog = new Dog(this, def.spawns.dog.x, def.spawns.dog.y);
    const all: Character[] = [human, dog];
    all.forEach((c) => this.respawn.set(c, { x: c.x, y: c.y }));

    const camera = new CameraController(this, def.width, def.height);
    this.chars = new CharacterManager(this, all, def.startCharacter, camera);
    this.input2 = new InputManager(this);

    const total =
      def.objects.filter((o) => o.type === 'biscuit').length +
      def.objects.filter((o) => o.type === 'digSpot' && o.reward !== 'none').length;
    this.collectibles = new CollectibleSystem(this.level.biscuits, total);
    this.interactions = new InteractionSystem(this, this.level.interactables, this.level.barkTargets, this.collectibles);
    this.interactions.touchMode = this.sys.game.device.input.touch;

    this.setupColliders(all);

    this.input.keyboard?.on('keydown-F1', () => {
      const on = !this.physics.world.drawDebug;
      this.physics.world.drawDebug = on;
      if (!this.physics.world.debugGraphic) this.physics.world.createDebugGraphic();
      this.physics.world.debugGraphic.setVisible(on).clear();
    });

    VirtualInput.reset();
    this.startTime = this.time.now;
    if (!this.scene.isActive('UI')) this.scene.launch('UI');
    bus.emit(EV.levelReady, def.name);
    bus.emit(EV.activeCharacterChanged, this.chars.active.id);
    bus.emit(EV.biscuitsChanged, this.collectibles.collected, total);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.input2.destroy());

    // handy for testing from the browser console
    (window as unknown as { __game?: unknown }).__game = this.game;
  }

  private setupColliders(chars: Character[]): void {
    const L = this.level;
    const gates = L.gates.map((g) => g.sprite);
    const solidsLike = [L.solids, ...gates] as unknown as Phaser.GameObjects.GameObject[];

    for (const c of chars) {
      this.physics.add.collider(c, solidsLike);
      this.physics.add.collider(c, L.oneWays);
      this.physics.add.collider(c, L.movingPlatforms);
      this.physics.add.collider(c, L.crates, (_c, crate) => this.onCrateContact(c, crate as Crate));
      L.hazards.forEach((h) =>
        this.physics.add.overlap(c, h.zone, () => {
          if (c.hurt(h.zone.x) && c.health <= 0) this.die(c, false);
        }),
      );
      L.checkpoints.forEach((cp) =>
        this.physics.add.overlap(c, cp.zone, () => {
          cp.activate();
          this.respawn.set(c, { x: cp.x, y: cp.y });
        }),
      );
    }
    for (const crate of L.crates) {
      this.physics.add.collider(crate, [...solidsLike, L.oneWays, ...L.movingPlatforms] as unknown as Phaser.GameObjects.GameObject[]);
    }
    if (L.crates.length > 1) this.physics.add.collider(L.crates, L.crates);

    // Characters can stand on each other, but walk through each other sideways:
    // they can never block or get stuck inside one another.
    const [a, b] = chars;
    this.physics.add.collider(a, b, undefined, (o1, o2) => {
      const c1 = o1 as Character;
      const c2 = o2 as Character;
      const [top, bottom] = c1.body.bottom < c2.body.bottom ? [c1, c2] : [c2, c1];
      return top.body.velocity.y >= 0 && top.body.bottom - bottom.body.top <= 14;
    });
  }

  private onCrateContact(c: Character, crate: Crate): void {
    if (!c.has('pushCrates')) return;
    const b = c.body;
    const dir = b.touching.right ? 1 : b.touching.left ? -1 : 0;
    if (dir === 0 || !c.isControlled || this.lastMoveX !== dir) return;
    if (!(b.blocked.down || b.touching.down)) return;
    c.pushTime = 0.15;
    // the crate goes slightly slower than the pusher so contact is kept every step
    crate.push(dir, c.def.movement.maxSpeed * c.def.movement.pushSpeedFactor * 0.95);
  }

  private lastMoveX = 0;

  update(time: number, delta: number): void {
    const dt = Math.min(delta / 1000, MAX_DT);
    const input = this.input2.read();
    this.lastMoveX = input.moveX;

    if (!this.finished && input.switchPressed) this.chars.switchNext();

    const active = this.chars.active;
    for (const c of this.chars.characters) {
      c.step(c === active && !this.finished ? input : NO_INPUT, dt);
    }
    this.level.movingPlatforms.forEach((m) => m.step(dt));
    this.level.crates.forEach((cr) => cr.step(dt));
    this.interactions.update(active, this.finished ? NO_INPUT : input);
    this.collectibles.update(this.chars.characters);
    this.chars.update(time, dt);

    const cam = this.cameras.main;
    for (const p of this.level.parallax) p.obj.tilePositionX = cam.scrollX * p.factor;
    for (const s of this.level.signs) s.update(active.x, active.y);

    this.checkFalls();
    this.checkGoal();
  }

  private checkFalls(): void {
    for (const c of this.chars.characters) {
      if (!c.controlsEnabled || c.y < this.level.def.height + 60) continue;
      this.die(c, true);
    }
  }

  /**
   * Removes the character from play and respawns it at its checkpoint.
   * A pit costs one heart; running out of hearts plays the death animation and
   * restores full health on respawn.
   */
  private die(c: Character, pit: boolean): void {
    if (!c.controlsEnabled) return;
    if (pit) c.takeDamage(1);
    const fatal = c.health <= 0;
    c.controlsEnabled = false;
    c.body.setAllowGravity(false);
    c.body.setVelocity(0, 0);
    c.clearBlink();
    if (fatal) {
      c.dead = true;
      c.playAction('death');
    }
    if (pit && c === this.chars.active) this.cameras.main.flash(250, 255, 255, 255);
    this.time.delayedCall(fatal ? 1500 : 650, () => {
      const r = this.respawn.get(c)!;
      c.teleport(r.x, r.y - 2);
      c.body.setAllowGravity(true);
      c.controlsEnabled = true;
      c.dead = false;
      c.anim.cancelAction();
      if (fatal) {
        c.restoreHealth();
        bus.emit(EV.toast, `${c.def.displayName} repart du dernier point de passage`);
      }
      c.hurtBlink();
    });
  }

  private checkGoal(): void {
    const goal = this.level.goal;
    if (this.finished || !goal) return;
    const inside = this.chars.characters.every((c) => goal.rect.contains(c.x, c.y - 4));
    if (!inside) return;
    this.finished = true;
    bus.emit(EV.levelComplete, {
      collected: this.collectibles.collected,
      total: this.collectibles.total,
      time: (this.time.now - this.startTime) / 1000,
    });
  }

  restartLevel(): void {
    this.scene.restart({ levelId: this.levelId });
  }
}
