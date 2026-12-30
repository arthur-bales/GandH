import Phaser from 'phaser';
import { Music } from '../audio/Music';
import { Sfx } from '../audio/Sfx';
import { BOSS } from '../config/boss';
import { animKey } from '../config/animations';
import { bus, EV } from '../core/events';
import { Progress } from '../core/Progress';
import { Dog } from '../characters/Dog';
import { InputManager, NO_INPUT, type InputFrame } from '../input/InputManager';
import { VirtualInput } from '../input/VirtualInput';
import { BOSS_LEVELS, sceneForLevel } from '../levels';
import type { BossLevelDefinition } from '../levels/types';
import { BossArena, BOSS_DEPTH } from '../boss/BossArena';
import { ChihuahuaBoss } from '../boss/ChihuahuaBoss';
import { ChihuahuaAI } from '../boss/ChihuahuaAI';
import { BossFightController } from '../boss/BossFightController';
import { speechBubble } from '../ui/SpeechBubble';
import type { EndScreenLayout } from '../ui/EndScreen';
import { FONT } from '../config/gameConfig';
import { BodySmoother } from '../utils/BodySmoother';
import { Fx } from '../utils/Fx';
import { dressLivingRoom } from '../render/livingRoom';
import { isFrozen } from '../utils/hitStop';

const MAX_DT = 1 / 30;

export interface BossResult {
  won: boolean;
  time: number;
  hearts: number;
  maxHearts: number;
  landed: number;
  taken: number;
  title: string;
  lines: string[];
  next?: string;
  image?: string;
  layout?: EndScreenLayout;
}

type Phase = 'intro' | 'fight' | 'victory' | 'defeat';

/**
 * Boss fight scene (level 4): Harley against the chihuahua in the living room.
 * Harley is the platformer character (same class, same controls, same physics);
 * the boss is driven by ChihuahuaAI, the rules by BossFightController, the
 * room by BossArena. HUD: BossHUD ('BossUI').
 */
export class BossScene extends Phaser.Scene {
  def!: BossLevelDefinition;
  arena!: BossArena;
  harley!: Dog;
  boss!: ChihuahuaBoss;
  ai!: ChihuahuaAI;
  fight!: BossFightController;
  phase: Phase = 'intro';
  /** Game time (s) since the scene started: tests wait on it (headless browsers run slower). */
  simTime = 0;
  private levelId = 'level4';
  private input2!: InputManager;
  private startTime = 0;
  private introTimers: Phaser.Time.TimerEvent[] = [];
  private introSkippable = false;
  /** Scripted walk (intro / victory): Harley runs toward this x. */
  private walkTo: number | null = null;
  private harleyBubble?: Phaser.GameObjects.Container;
  private hopPending = false;
  private introJump?: Phaser.Tweens.Tween;
  /** Victory / defeat result once announced (the HUD shows it again if it is rebuilt, e.g. on rotation). */
  result?: BossResult;

  constructor() {
    super('Boss');
  }

  init(data: { levelId?: string }): void {
    this.levelId = data.levelId ?? 'level4';
    this.phase = 'intro';
    this.simTime = 0;
    this.introTimers = [];
    this.introSkippable = false;
    this.walkTo = null;
    this.harleyBubble = undefined;
    this.hopPending = false;
    this.introJump = undefined;
    this.result = undefined;
  }

  create(): void {
    const def = BOSS_LEVELS[this.levelId];
    if (!def) throw new Error(`Unknown boss level "${this.levelId}"`);
    this.def = def;
    const touch = this.sys.game.device.input.touch;
    this.cameras.main.setBackgroundColor('#2b2340');
    this.arena = new BossArena(this, touch);
    const A = this.arena;

    // walls and floor: the world bounds (Harley collides with them)
    this.physics.world.gravity.y = 0;
    this.physics.world.setBounds(A.left, -600, A.right - A.left, A.groundY + 600);
    this.physics.world.setBoundsCollision(true, true, false, true);

    this.harley = new Dog(this, A.left + 40, A.groundY);
    this.harley.setActiveCharacter(true);
    this.harley.setDepth(BOSS_DEPTH.harley);
    this.harley.facing = 1;
    this.harley.fx = new Fx(this, BOSS_DEPTH.effects - 1, [0xe4ddd6, 0xc9beb6, 0xa99fa3]); // dust of the carpet
    new BodySmoother(this).add(this.harley, this.harley.squash);

    // the chihuahua waits on the couch
    const seat = A.couchSeat;
    this.boss = new ChihuahuaBoss(this, A, seat.x + 70);
    this.boss.lift = A.groundY - seat.y;
    this.boss.face(-1);
    this.boss.update();
    this.ai = new ChihuahuaAI(this.boss, A);
    this.ai.onTaunt = () => this.boss.say(Phaser.Utils.Array.GetRandom(def.story.taunts), 1500);
    this.ai.onWallSlam = () => {
      Sfx.play(this, 'bonk');
      this.cameras.main.shake(160, 0.008);
      this.boss.squash.kick(0.2);
      this.boss.dust(6, -this.boss.facing);
      this.fight.popWord('BONK !', this.boss.x + this.boss.facing * 30, this.boss.top - 20, '#ffd166', true);
    };

    dressLivingRoom(this, A, this.harley, this.boss);

    this.fight = new BossFightController(this, A, this.harley, this.boss, this.ai);
    this.fight.onBossHit = (hp) => this.onBossHit(hp);
    this.fight.onBossDefeated = () => this.victory();
    this.fight.onHarleyDown = () => this.defeat();

    this.input2 = new InputManager(this);
    // window resized / phone rotated: keep the room centred in the new view
    const onResize = () => this.cameras.main.centerOn(A.width / 2, A.height / 2);
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, onResize);
      this.input2.destroy();
    });
    VirtualInput.reset();
    this.cameras.main.fadeIn(400, 43, 35, 64);
    Music.playLevel(this, this.levelId);

    if (this.scene.isActive('BossUI')) this.scene.stop('BossUI');
    this.scene.launch('BossUI');
    bus.emit(EV.healthChanged, 'dog', this.harley.health, this.harley.def.maxHealth);
    this.playIntro();
  }

  // ------------------------------------------------------------------ intro
  private later(ms: number, fn: () => void): void {
    this.introTimers.push(this.time.delayedCall(ms, fn));
  }

  private playIntro(): void {
    const A = this.arena;
    const story = this.def.story;
    this.walkTo = A.left + 150;
    this.later(1000, () => (this.introSkippable = true));
    this.later(700, () => {
      this.boss.say(story.intro[0].text, 2100);
      Sfx.play(this, 'growl');
    });
    // jumps off the couch, in an arc, and lands facing Harley
    this.later(2700, () => {
      const from = { x: this.boss.x, lift: this.boss.lift };
      const toX = Math.min(A.right - 160, A.centerX + 200);
      this.boss.play('strike', true);
      Sfx.play(this, 'jump', { pitch: 1.4 });
      this.introJump = this.tweens.addCounter({
        from: 0,
        to: 1,
        duration: 620,
        onUpdate: (tw) => {
          const t = tw.getValue() ?? 0;
          this.boss.x = Phaser.Math.Linear(from.x, toX, t);
          this.boss.lift = Phaser.Math.Linear(from.lift, 0, t) + Math.sin(Math.PI * t) * 70;
        },
        onComplete: () => {
          this.boss.lift = 0;
          this.boss.play('recover', true);
          this.boss.dust(6);
          this.boss.squash.kick(-0.25);
          Sfx.play(this, 'thud');
          this.cameras.main.shake(180, 0.007);
        },
      });
    });
    this.later(3500, () => this.harleySays(story.intro[1].text, 1500));
    this.later(4200, () => {
      this.boss.play('idle');
      bus.emit(EV.bossShow, BOSS.name, this.boss.health, this.boss.maxHealth);
      Sfx.play(this, 'growl', { pitch: 0.85 });
    });
    this.later(5300, () => this.startFight());
  }

  /** Jump / bark during the intro: straight to the fight. */
  private skipIntro(): void {
    for (const t of this.introTimers) t.remove(false);
    this.introTimers = [];
    this.tweens.killTweensOf(this.boss);
    this.introJump?.stop();
    const A = this.arena;
    this.boss.x = Math.min(A.right - 160, A.centerX + 200);
    this.boss.lift = 0;
    this.boss.play('idle');
    this.harley.teleport(Math.max(this.harley.x, A.left + 150), A.groundY);
    bus.emit(EV.bossShow, BOSS.name, this.boss.health, this.boss.maxHealth);
    this.startFight();
  }

  private startFight(): void {
    if (this.phase !== 'intro') return;
    this.introTimers.forEach((t) => t.remove(false));
    this.introTimers = [];
    this.walkTo = null;
    this.phase = 'fight';
    this.startTime = this.simTime;
    this.ai.start();
    this.fight.enabled = true;
    bus.emit(EV.toast, 'COMBAT !');
    bus.emit(EV.bossHelp, true);
  }

  /** Speech bubble above Harley. */
  private harleySays(text: string, duration: number): void {
    this.harleyBubble?.destroy();
    const b = speechBubble(this, text).setDepth(BOSS_DEPTH.bubbles);
    this.harleyBubble = b;
    this.placeHarleyBubble();
    b.setScale(0.4);
    this.tweens.add({ targets: b, scale: 1, duration: 200, ease: 'Back.easeOut' });
    if (this.harley.bark()) Sfx.play(this, 'bark');
    this.time.delayedCall(duration, () => {
      if (this.harleyBubble !== b) return;
      this.harleyBubble = undefined;
      this.tweens.add({ targets: b, alpha: 0, duration: 200, onComplete: () => b.destroy() });
    });
  }

  private placeHarleyBubble(): void {
    const b = this.harleyBubble;
    if (!b) return;
    const hw = (b.getData('w') as number) / 2 + 6;
    const bh = b.getData('h') as number;
    b.setPosition(Phaser.Math.Clamp(this.harley.x, hw, this.arena.width - hw), this.harley.y - 78 - bh / 2);
  }

  // ------------------------------------------------------------------ frame
  update(_time: number, delta: number): void {
    const frozen = isFrozen(this); // hit stop: nothing moves, the keys are still read
    if (!frozen) this.simTime += delta / 1000;
    const dt = frozen ? 0 : Math.min(delta / 1000, MAX_DT);
    const input = this.input2.read();

    if (this.phase === 'intro' && this.introSkippable && (input.jumpPressed || input.barkPressed)) this.skipIntro();

    let frame: InputFrame = NO_INPUT;
    if (this.phase === 'fight') frame = input;
    else if (this.walkTo !== null) {
      const dx = this.walkTo - this.harley.x;
      if (Math.abs(dx) > 8) frame = { ...NO_INPUT, moveX: dx > 0 ? 1 : -1 };
      else this.walkTo = null;
    }
    if (this.phase !== 'victory' || this.harley.body.enable) this.harley.step(frame, dt);

    this.ai.aimX = this.harley.x;
    this.ai.update(dt, { x: this.harley.x, blinking: this.harley.isInvulnerable });
    this.fight.update(dt, this.phase === 'fight' ? input : NO_INPUT);
    this.placeHarleyBubble();
    if (this.phase === 'victory' && this.hopPending && this.walkTo === null) {
      this.hopPending = false;
      this.hopOnCouch();
    }
  }

  // ------------------------------------------------------------------ outcomes
  private onBossHit(hp: number): void {
    bus.emit(EV.bossHealth, hp, this.boss.maxHealth);
    if (hp === BOSS.rageAt) {
      // second phase: angrier, faster, two charges in a row
      this.boss.rage = true;
      this.time.delayedCall(260, () => this.boss.calmTint());
      this.time.delayedCall(500, () => {
        if (this.ai.state === 'dead') return;
        this.boss.say('GRRR… Là, je m’énerve !', 1500);
        Sfx.play(this, 'growl', { pitch: 0.8 });
        this.cameras.main.shake(260, 0.006);
        bus.emit(EV.toast, 'Elle est furieuse !');
      });
    }
  }

  private victory(): void {
    if (this.phase !== 'fight') return;
    this.phase = 'victory';
    this.fight.enabled = false;
    bus.emit(EV.bossHelp, false);
    const time = this.simTime - this.startTime;
    Progress.complete(this.def.id, { biscuits: 0, total: 0, time }, this.def.next);
    this.time.delayedCall(500, () => Sfx.play(this, 'victory'));
    this.time.delayedCall(900, () => bus.emit(EV.toast, this.def.story.outroTitle));
    // "Zzz" over the sleeping chihuahua
    this.time.addEvent({
      delay: 700,
      startAt: 0,
      loop: true,
      callback: () => {
        const z = this.add.text(this.boss.x + this.boss.facing * 24, this.arena.groundY - 40, 'z', { fontFamily: FONT, fontSize: '16px', fontStyle: 'bold', color: '#ffffff', stroke: '#2b2340', strokeThickness: 4 }).setDepth(BOSS_DEPTH.effects);
        this.tweens.add({ targets: z, x: z.x + 18, y: z.y - 40, scale: 1.6, alpha: 0, duration: 1500, onComplete: () => z.destroy() });
      },
    });
    // Harley takes the couch back: walks to it and hops on the seat
    const seat = this.arena.couchSeat;
    this.time.delayedCall(1500, () => {
      if (!this.harley.onGround) this.harley.teleport(this.harley.x, this.arena.groundY);
      this.walkTo = seat.x - (seat.x > this.boss.x ? -40 : 40);
    });
    this.time.delayedCall(1500, () => (this.hopPending = true));
    // safety: never waits forever for the walk
    this.time.delayedCall(3600, () => {
      if (this.hopPending) this.walkTo = null;
    });
    this.time.delayedCall(5200, () => {
      this.result = this.makeResult(true, this.def.story.outroTitle, this.def.story.outro);
      bus.emit(EV.levelComplete, this.result);
    });
  }

  private hopOnCouch(): void {
    const h = this.harley;
    const seat = this.arena.couchSeat;
    h.body.setVelocity(0, 0);
    h.body.enable = false;
    h.anim.cancelAction();
    const tx = Phaser.Math.Clamp(h.x + (seat.x >= h.x ? 30 : -30), seat.x - 160, seat.x + 160);
    h.facing = tx >= h.x ? 1 : -1;
    h.setFlipX(h.facing < 0);
    h.play(animKey('dog', 'jump'));
    Sfx.play(this, 'jump', { pitch: 1.15 });
    const from = { x: h.x, y: h.y };
    this.tweens.addCounter({
      from: 0,
      to: 1,
      duration: 520,
      onUpdate: (tw) => {
        const t = tw.getValue() ?? 0;
        h.setPosition(Phaser.Math.Linear(from.x, tx, t), Phaser.Math.Linear(from.y, seat.y, t) - Math.sin(Math.PI * t) * 70);
      },
      onComplete: () => {
        h.play(animKey('dog', 'idle'));
        h.facing = h.x < this.boss.x ? 1 : -1;
        h.setFlipX(h.facing < 0);
        this.harleySays('Wouf ! Mon canapé !', 1800);
        for (let i = 0; i < 7; i++) {
          const ht = this.add.text(h.x + Phaser.Math.Between(-44, 44), h.y - 96 - Phaser.Math.Between(0, 16), '❤', { fontSize: `${Phaser.Math.Between(14, 24)}px`, color: '#ef476f' }).setOrigin(0.5).setDepth(BOSS_DEPTH.effects);
          this.tweens.add({ targets: ht, y: ht.y - Phaser.Math.Between(60, 110), alpha: 0, duration: 1300, delay: i * 120, ease: 'Cubic.easeOut', onComplete: () => ht.destroy() });
        }
      },
    });
  }

  private defeat(): void {
    if (this.phase !== 'fight') return;
    this.phase = 'defeat';
    this.fight.enabled = false;
    bus.emit(EV.bossHelp, false);
    const h = this.harley;
    h.controlsEnabled = false;
    h.dead = true;
    // Harley has no death animation: the hurt pose, held, then lying still
    h.anim.cancelAction();
    h.play(animKey('dog', 'hurt'));
    this.time.delayedCall(900, () => this.tweens.add({ targets: h, angle: h.facing * -80, duration: 260, ease: 'Quad.easeIn' }));
    this.ai.gloat();
    this.boss.faceTowards(h.x);
    this.time.delayedCall(700, () => this.boss.say(Phaser.Utils.Array.GetRandom(['Et reste sur le tapis !', 'Le canapé, c’est à MOI !', 'Trop facile !']), 2000));
    this.time.delayedCall(800, () => {
      this.tweens.add({ targets: this.boss, lift: 14, duration: 150, yoyo: true, repeat: 2, ease: 'Quad.easeOut' });
      Sfx.play(this, 'defeat');
    });
    this.time.delayedCall(2600, () => {
      this.result = this.makeResult(false, this.def.story.defeatTitle, [this.def.story.defeat]);
      bus.emit(EV.gameOver, this.result);
    });
  }

  private makeResult(won: boolean, title: string, lines: string[]): BossResult {
    return {
      won,
      time: this.simTime - this.startTime,
      hearts: this.harley.health,
      maxHearts: this.harley.def.maxHealth,
      landed: this.fight.landed,
      taken: this.fight.taken,
      title,
      lines,
      next: this.def.next,
      ...(won ? { image: this.def.story.outroImage, layout: this.def.story.outroLayout } : {}),
    };
  }

  // ------------------------------------------------------------------ flow
  restartLevel(): void {
    this.scene.restart({ levelId: this.levelId });
  }

  /** "Niveau suivant": returns false when the level does not exist yet. */
  startLevel(id: string): boolean {
    const target = sceneForLevel(id);
    if (!target) return false;
    if (target === 'Boss') {
      this.scene.restart({ levelId: id });
      return true;
    }
    this.scene.stop('BossUI');
    this.scene.start(target, { levelId: id });
    return true;
  }
}
