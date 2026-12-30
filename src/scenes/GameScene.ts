import Phaser from 'phaser';
import { DEBUG } from '../config/gameConfig';
import { bus, EV } from '../core/events';
import { InputManager, NO_INPUT } from '../input/InputManager';
import { VirtualInput } from '../input/VirtualInput';
import { FIRST_LEVEL, LEVELS, sceneForLevel } from '../levels';
import { LevelLoader, type BuiltLevel } from '../levels/LevelLoader';
import { Human } from '../characters/Human';
import { Dog } from '../characters/Dog';
import type { Character } from '../characters/Character';
import { CharacterManager } from '../systems/CharacterManager';
import { CameraController } from '../systems/CameraController';
import { CollectibleSystem } from '../systems/CollectibleSystem';
import { InteractionSystem } from '../systems/InteractionSystem';
import type { Crate } from '../objects/Crate';
import { CHARACTER_ORDER, CHARACTERS, type CharacterId } from '../config/characters';
import { SPRITE_MANIFESTS, animKey, textureKey } from '../config/animations';
import { DEPTH } from '../config/gameConfig';
import { Music } from '../audio/Music';
import { Sfx } from '../audio/Sfx';
import { BodySmoother } from '../utils/BodySmoother';
import { Fx } from '../utils/Fx';
import { hitStop, isFrozen } from '../utils/hitStop';
import { dressForest } from '../render/forest';
import { updateHighlights } from '../utils/highlight';
import { registerCharacterAnimations } from '../characters/animationRegistry';
import { Progress } from '../core/Progress';
import type { HintDone } from '../levels/types';

const MAX_DT = 1 / 30;

/** What the end-of-level screen shows. */
export interface LevelResult {
  collected: number;
  total: number;
  time: number;
  title?: string;
  lines?: string[];
}

export class GameScene extends Phaser.Scene {
  level!: BuiltLevel;
  chars!: CharacterManager;
  private input2!: InputManager;
  collectibles!: CollectibleSystem;
  private interactions!: InteractionSystem;
  private respawn = new Map<Character, { x: number; y: number }>();
  private finished = false;
  /** Time played in this level (s): the pause menu does not count. */
  playTime = 0;
  private fx!: Fx;
  private pushFx = 0;
  private levelId = '';
  /** Non-playable characters standing in the level (by character id). */
  npcs = new Map<CharacterId, Phaser.GameObjects.Sprite>();
  /** The player has switched character at least once in this level (hints). */
  switched = false;
  private missingWarned = false;
  /** The UI's story card is on screen (hints wait for it to close: they would overlap). */
  introOpen = false;
  /** Story intro already shown for this level (survives UI rebuilds, reset on restart). */
  introShown = false;
  /** End-of-level result once announced (the HUD shows it again if it is rebuilt, e.g. on rotation). */
  result?: LevelResult;

  constructor() {
    super('Game');
  }

  init(data: { levelId?: string }): void {
    this.levelId = data.levelId ?? FIRST_LEVEL;
    this.finished = false;
    this.playTime = 0;
    this.pushFx = 0;
    this.respawn.clear();
    this.npcs.clear();
    this.introShown = false;
    this.switched = false;
    this.missingWarned = false;
    this.introOpen = false;
    this.result = undefined;
  }

  create(): void {
    const def = LEVELS[this.levelId];
    if (!def) throw new Error(`Unknown level "${this.levelId}"`);

    this.cameras.main.fadeIn(400, 43, 35, 64);
    Music.playLevel(this, this.levelId);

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

    const playable = CHARACTER_ORDER.filter((id) => (def.playable ?? CHARACTER_ORDER).includes(id));
    const all: Character[] = playable.map((id) =>
      id === 'human' ? new Human(this, def.spawns.human.x, def.spawns.human.y) : new Dog(this, def.spawns.dog.x, def.spawns.dog.y),
    );
    def.npcs?.forEach((n) => this.addNpc(n.character, n.x, n.y, n.facing ?? 1));
    all.forEach((c) => this.respawn.set(c, { x: c.x, y: c.y }));

    const camera = new CameraController(this, def.width, def.height);
    this.chars = new CharacterManager(this, all, playable.includes(def.startCharacter) ? def.startCharacter : playable[0], camera);
    this.input2 = new InputManager(this);
    this.setupEffects(all);

    const total =
      def.objects.filter((o) => o.type === 'biscuit').length +
      def.objects.filter((o) => o.type === 'digSpot' && o.reward !== 'none').length;
    this.collectibles = new CollectibleSystem(this.level.biscuits, total);
    this.interactions = new InteractionSystem(this, this.level.interactables, this.level.barkTargets, this.collectibles);
    this.interactions.touchMode = this.sys.game.device.input.touch;

    dressForest(this, this.level, all, this.npcs.values(), () => this.chars.active);

    this.setupColliders(all);
    // gates never close onto a character or a block standing in the doorway
    const tmp = new Phaser.Geom.Rectangle();
    const blockers = () => [...all.map((c) => c.body), ...this.level.crates.map((k) => k.body)];
    for (const g of this.level.gates) {
      g.isOccupied = (r) => blockers().some((b) => Phaser.Geom.Intersects.RectangleToRectangle(r, tmp.setTo(b.x, b.y, b.width, b.height)));
    }

    this.input.keyboard?.on('keydown-F1', () => {
      const on = !this.physics.world.drawDebug;
      this.physics.world.drawDebug = on;
      if (!this.physics.world.debugGraphic) this.physics.world.createDebugGraphic();
      this.physics.world.debugGraphic.setVisible(on).clear();
    });

    VirtualInput.reset();
    // the HUD is rebuilt for every level start: its layout depends on the level
    // (playable characters, switch button, story card, hints waiting for it)
    this.scene.stop('UI');
    this.scene.launch('UI');
    bus.emit(EV.levelReady, def.name);
    bus.emit(EV.activeCharacterChanged, this.chars.active.id);
    bus.emit(EV.biscuitsChanged, this.collectibles.collected, total);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.input2.destroy());

  }

  /** A character standing in the level, playing its idle animation (no physics). */
  private addNpc(id: CharacterId, x: number, y: number, facing: 1 | -1): void {
    const tex = textureKey(id, 'idle');
    if (!this.textures.exists(tex)) return;
    registerCharacterAnimations(this, id);
    const m = SPRITE_MANIFESTS[id];
    const spr = this.add.sprite(x, y, tex, 0).setOrigin(m.anchor.x, m.anchor.y).setScale(CHARACTERS[id].displayScale).setFlipX(facing < 0).setDepth(DEPTH.inactiveCharacter);
    spr.play(animKey(id, 'idle'));
    this.npcs.set(id, spr);
  }

  /** Dust, leaves… and bodies drawn smoothly on every screen. */
  private setupEffects(chars: Character[]): void {
    this.fx = new Fx(this, DEPTH.effects);
    for (const c of chars) c.fx = this.fx;
    for (const o of [...this.level.gates, ...this.level.bouncePads, ...this.level.checkpoints]) o.fx = this.fx;
    const smoother = new BodySmoother(this);
    for (const c of chars) smoother.add(c, c.squash);
    for (const o of [...this.level.crates, ...this.level.movingPlatforms]) smoother.add(o);
    // the halos follow what is drawn: updated last
    const halos = () => updateHighlights(this);
    this.events.on(Phaser.Scenes.Events.POST_UPDATE, halos);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.events.off(Phaser.Scenes.Events.POST_UPDATE, halos));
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
          if (c.hurt(h.zone.x)) {
            h.snap();
            this.hurtFeedback(c);
            if (c.health <= 0) this.die(c, false);
          }
        }),
      );
      L.bouncePads.forEach((bp) => this.physics.add.collider(c, bp.zone, () => bp.onContact(c)));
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
    if (chars.length < 2) return;
    const [a, b] = chars;
    this.physics.add.collider(a, b, undefined, (o1, o2) => {
      const c1 = o1 as Character;
      const c2 = o2 as Character;
      const [top, bottom] = c1.body.bottom < c2.body.bottom ? [c1, c2] : [c2, c1];
      return top.body.velocity.y >= 0 && top.body.bottom - bottom.body.top <= 14;
    });
  }

  /** A blow must be felt: cry, short freeze (the trap already shakes the screen). */
  private hurtFeedback(c: Character): void {
    if (c.id === 'dog') Sfx.play(this, 'hurt');
    else Sfx.play(this, 'hit', { pitch: 0.8 });
    if (c === this.chars.active) hitStop(this, 70);
  }

  private onCrateContact(c: Character, crate: Crate): void {
    if (!c.has('pushCrates')) return;
    const b = c.body;
    const dir = b.touching.right ? 1 : b.touching.left ? -1 : 0;
    if (dir === 0 || !c.isControlled || this.lastMoveX !== dir) return;
    if (!(b.blocked.down || b.touching.down)) return;
    c.pushTime = 0.15;
    if (this.playTime >= this.pushFx && Math.abs(crate.body.velocity.x) > 20) {
      this.pushFx = this.playTime + 0.24;
      Sfx.play(this, 'scrape');
      this.fx.dust(crate.x - dir * crate.displayWidth * 0.4, crate.body.bottom, 3, -dir * 50);
    }
    // the crate goes slightly slower than the pusher so contact is kept every step
    crate.push(dir, c.def.movement.maxSpeed * c.def.movement.pushSpeedFactor * 0.95);
  }

  private lastMoveX = 0;

  update(time: number, delta: number): void {
    const dt = isFrozen(this) ? 0 : Math.min(delta / 1000, MAX_DT);
    if (!this.finished) this.playTime += dt;
    const input = this.input2.read();
    this.lastMoveX = input.moveX;

    if (!this.finished && input.switchPressed && this.chars.characters.length > 1) {
      this.chars.switchNext();
      this.switched = true;
    }

    const active = this.chars.active;
    for (const c of this.chars.characters) {
      c.step(c === active && !this.finished ? input : NO_INPUT, dt);
    }
    this.level.movingPlatforms.forEach((m) => m.step(dt));
    this.level.crates.forEach((cr) => cr.step(dt));
    this.interactions.update(active, this.finished ? NO_INPUT : input, dt);
    this.collectibles.update(this.chars.characters);
    this.chars.update(time, dt);

    const cam = this.cameras.main;
    for (const p of this.level.parallax) p.obj.tilePositionX = cam.scrollX * p.factor;
    for (const f of this.level.onCamera) f(cam);
    this.level.culler.update(cam);
    for (const p of this.level.plants) p.update(this.chars.characters, this.fx);
    for (const s of this.level.signs) s.update(active.x, active.y);
    this.updatePlates();
    this.updateHints(active);

    this.checkFalls();
    this.checkGoal();
  }

  /** Pressure plates: Georges or a block weighs enough, Harley does not. */
  private updatePlates(): void {
    const r = new Phaser.Geom.Rectangle();
    const on = (plate: Phaser.Geom.Rectangle, b: Phaser.Physics.Arcade.Body) =>
      Phaser.Geom.Intersects.RectangleToRectangle(plate, r.setTo(b.x, b.y, b.width, b.height)) && b.bottom <= plate.bottom + 2;
    for (const p of this.level.plates) {
      const heavy = this.chars.characters.some((c) => c.id === 'human' && c.controlsEnabled && on(p.rect, c.body)) || this.level.crates.some((k) => on(p.rect, k.body));
      const light = this.chars.characters.some((c) => c.id === 'dog' && on(p.rect, c.body));
      p.update(heavy, light);
    }
  }

  /** Contextual hints: hidden for good once their condition is met. */
  private updateHints(active: Character): void {
    for (const h of this.level.hints) {
      if (!h.hint.done && h.done && this.hintDone(h.done)) h.hint.done = true;
      if (h.after && !h.hint.armed) h.hint.armed = this.hintDone(h.after);
      h.hint.update(active.id, active.x, active.y, (this.introShown || !this.level.def.story) && !this.introOpen && !this.finished);
    }
  }

  private hintDone(d: HintDone): boolean {
    if (d.switched && this.switched) return true;
    if (d.opened) {
      const g = this.level.gates.find((x) => x.id === d.opened);
      const m = this.level.movingPlatforms.find((x) => x.id === d.opened);
      if (g?.everOpened || m?.activated) return true;
    }
    if (d.passed) {
      const p = d.passed;
      const ok = (c: Character) => c.x > p.x && (p.maxY === undefined || c.y <= p.maxY);
      const cs = this.chars.characters;
      if (p.who === 'any' && cs.some(ok)) return true;
      if (p.who === 'both' && cs.every(ok)) return true;
      const c = cs.find((x) => x.id === p.who);
      if (c && ok(c)) return true;
    }
    return false;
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
    // in a pit the character is already off screen; hit on the ground, it falls where it stands
    if (pit) {
      c.body.setAllowGravity(false);
      this.hurtFeedback(c);
    }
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
      c.squash.kick(0.2);
      this.fx.sparkle(r.x, r.y - c.def.body.height / 2, 8);
    });
  }

  private checkGoal(): void {
    const goal = this.level.goal;
    if (this.finished || !goal) return;
    const insideOf = this.chars.characters.map((c) => goal.rect.contains(c.x, c.y - 4));
    if (!insideOf.every(Boolean)) {
      // the controlled character made it, but not its partner: say who is missing (once)
      const a = this.chars.active;
      const missing = this.chars.characters.find((_c, i) => !insideOf[i]);
      if (missing && missing !== a && goal.rect.contains(a.x, a.y - 4)) {
        if (!this.missingWarned) {
          this.missingWarned = true;
          bus.emit(EV.toast, `Il manque ${missing.def.displayName} !`);
        }
      } else if (!goal.rect.contains(a.x, a.y - 4)) {
        this.missingWarned = false;
      }
      return;
    }
    this.finished = true;
    const def = this.level.def;
    const story = def.story;
    const time = this.playTime;
    this.chars.hideArrow();
    this.time.delayedCall(this.level.vehicle ? 500 : 350, () => Sfx.play(this, 'victory', { volume: 0.8 }));
    Progress.complete(def.id, { biscuits: this.collectibles.collected, total: this.collectibles.total, time }, def.next);
    const result: LevelResult = { collected: this.collectibles.collected, total: this.collectibles.total, time, title: story?.outroTitle, lines: story?.outro };
    const announce = () => {
      this.result = result;
      bus.emit(EV.levelComplete, result);
    };
    if (this.level.vehicle) {
      this.departure(this.level.vehicle, story?.outroTitle);
      this.time.delayedCall(3600, announce);
      return;
    }
    this.celebrate();
    announce();
  }

  /**
   * End of a level with a vehicle: Harley and Georges walk to the door and get
   * in, the door slams, and the van drives away in a puff of smoke.
   */
  private departure(van: Phaser.GameObjects.Image, line?: string): void {
    if (line) bus.emit(EV.toast, line);
    const doorX = van.x + (van.flipX ? 1 : -1) * van.displayWidth * 0.05;
    const human = this.chars.byId('human');
    const dog = this.chars.byId('dog');
    if (dog?.playAction('bark')) this.time.delayedCall(180, () => Sfx.play(this, 'bark'));
    // hearts of joy
    for (let i = 0; i < 6; i++) {
      const h = this.add.text(doorX + Phaser.Math.Between(-60, 60), van.y - 120, '❤', { fontSize: `${Phaser.Math.Between(20, 32)}px`, color: '#ef476f' }).setOrigin(0.5).setDepth(DEPTH.effects);
      this.tweens.add({ targets: h, y: h.y - Phaser.Math.Between(80, 150), alpha: 0, duration: 1300, delay: i * 120, ease: 'Cubic.easeOut', onComplete: () => h.destroy() });
    }
    this.chars.characters.forEach((c, i) => {
      this.time.delayedCall(900 + i * 250, () => {
        c.controlsEnabled = false;
        c.clearBlink();
        c.body.setVelocity(0, 0);
        c.body.setAllowGravity(false);
        c.body.enable = false;
        c.facing = doorX >= c.x ? 1 : -1;
        c.setFlipX(c.facing < 0);
        c.anim.cancelAction();
        this.tweens.add({ targets: c, x: doorX + (c === human ? -10 : 14), alpha: 0, duration: 520, ease: 'Quad.easeIn' });
      });
    });
    const shadow = van.getData('shadow') as Phaser.GameObjects.Image | undefined;
    this.time.delayedCall(1700, () => {
      this.cameras.main.shake(120, 0.004); // door slams
      Sfx.play(this, 'door');
      this.time.delayedCall(250, () => {
        Sfx.play(this, 'engine');
        van.setData('lights', true);
      });
      const dir = van.flipX ? -1 : 1;
      const rearX = () => van.x - dir * van.displayWidth * 0.5;
      const puffs = this.time.addEvent({
        delay: 70,
        repeat: 26,
        callback: () => {
          const p = this.add.image(rearX(), van.y - 22, 'soft_glow').setTint(0x9a96a8).setAlpha(0.7).setScale(0.25).setDepth(DEPTH.objects);
          this.tweens.add({ targets: p, x: p.x - dir * Phaser.Math.Between(30, 70), y: p.y - Phaser.Math.Between(20, 50), scale: 0.7, alpha: 0, duration: 700, onComplete: () => p.destroy() });
        },
      });
      this.tweens.add({ targets: van, y: van.y - 3, duration: 90, yoyo: true, repeat: 3 });
      this.tweens.add({
        targets: [van, shadow].filter(Boolean),
        x: `+=${dir * 1500}`,
        duration: 2300,
        delay: 350,
        ease: 'Quad.easeIn',
        onComplete: () => puffs.remove(),
      });
    });
  }

  /** Reunion: the NPC turns toward the player and hearts fly up between them. */
  private celebrate(): void {
    const a = this.chars.active;
    for (const npc of this.npcs.values()) {
      npc.setFlipX(a.x < npc.x);
      a.facing = npc.x >= a.x ? 1 : -1;
      a.setFlipX(a.facing < 0);
      this.tweens.add({ targets: npc, y: npc.y - 18, duration: 160, yoyo: true, repeat: 2, ease: 'Quad.easeOut' });
      const mx = (npc.x + a.x) / 2;
      for (let i = 0; i < 7; i++) {
        const h = this.add.text(mx + Phaser.Math.Between(-50, 50), a.y - 60, '❤', { fontSize: `${Phaser.Math.Between(20, 34)}px`, color: '#ef476f' }).setOrigin(0.5).setDepth(DEPTH.effects);
        this.tweens.add({ targets: h, y: h.y - Phaser.Math.Between(80, 160), alpha: 0, duration: 1300, delay: i * 120, ease: 'Cubic.easeOut', onComplete: () => h.destroy() });
      }
    }
    if (this.npcs.size && a.playAction('bark')) this.time.delayedCall(180, () => Sfx.play(this, 'bark'));
  }

  /** Switches to another level (end screen's "Niveau suivant"). */
  startLevel(id: string): void {
    const target = sceneForLevel(id);
    if (target === 'Drive' || target === 'Boss') {
      // a driving level / a boss fight: its own scene and HUD
      this.scene.stop('UI');
      this.scene.start(target, { levelId: id });
      return;
    }
    this.scene.restart({ levelId: id });
  }

  restartLevel(): void {
    this.scene.restart({ levelId: this.levelId });
  }
}
