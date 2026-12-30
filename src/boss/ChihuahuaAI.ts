import Phaser from 'phaser';
import { Sfx } from '../audio/Sfx';
import { BOSS } from '../config/boss';
import type { BossArena } from './BossArena';
import type { ChihuahuaBoss } from './ChihuahuaBoss';

export type BossState =
  | 'intro'
  | 'idle'
  | 'approach'
  | 'windup'
  | 'charge'
  | 'skid'
  | 'recovery'
  | 'biteWindup'
  | 'bite'
  | 'biteRecover'
  | 'taunt'
  | 'hurt'
  | 'dead'
  | 'gloat';

/** What the AI needs to know about Harley each frame. */
export interface Target {
  x: number;
  /** Harley was just hurt / is blinking: no new attack starts (mercy). */
  blinking: boolean;
}

/**
 * The chihuahua's brain: a small state machine.
 *
 *   idle (observes, growls) ──► approach ──► biteWindup ► bite ► biteRecover*
 *     │                    └─► windup (backs off, "!") ► charge ► skid / wall ► recovery*
 *     └─► taunt*                                              (rage: a second charge first)
 *   any ──hit──► hurt ──► idle         health 0 ──► dead
 *
 * (*) = vulnerable: Harley's bark or a jump on the head hurts him.
 * Every attack is announced (crouch + "!" + growl) and followed by an opening.
 */
export class ChihuahuaAI {
  state: BossState = 'intro';
  /** Seconds left in the current state (when it is timed). */
  private t = 0;
  private dir: 1 | -1 = -1;
  private chargeStop = 0;
  private chargesLeft = 0;
  private biteCooldown = 0;
  private lastMove: 'charge' | 'bite' | 'taunt' | 'none' = 'none';
  private chargesInARow = 0;
  private hurtInvuln = 0;
  /** True while the bite's jaws are closing (damage zone active). */
  private biteActive = false;
  private vx = 0;
  private hitWall = false;
  private rng: () => number;
  /** Called when the chihuahua taunts (the scene picks the line). */
  onTaunt?: () => void;
  /** Called when he slams into a wall at the end of a charge. */
  onWallSlam?: () => void;

  constructor(private boss: ChihuahuaBoss, private arena: BossArena, rng: () => number = Math.random) {
    this.rng = rng;
  }

  get rage(): boolean {
    return this.boss.health > 0 && this.boss.health <= BOSS.rageAt;
  }

  /** Open to Harley's attacks. */
  get vulnerable(): boolean {
    return (this.state === 'recovery' || this.state === 'biteRecover' || this.state === 'taunt') && this.hurtInvuln <= 0;
  }

  /** Touching him hurts Harley (charging body / closing jaws). */
  get dangerZone(): Phaser.Geom.Rectangle | null {
    if (this.state === 'charge') {
      const b = this.boss.body;
      return new Phaser.Geom.Rectangle(b.x + 6, b.y + 6, b.width - 12, b.height - 6);
    }
    if (this.state === 'bite' && this.biteActive) {
      const reach = BOSS.bite.reach;
      const f = this.boss.front;
      const x0 = this.boss.facing > 0 ? f - 26 : f - reach;
      return new Phaser.Geom.Rectangle(x0, this.arena.groundY - 64, reach + 26, 64);
    }
    return null;
  }

  get busyAttacking(): boolean {
    return this.state === 'charge' || this.state === 'bite';
  }

  get isInvulnerable(): boolean {
    return this.hurtInvuln > 0;
  }

  // ------------------------------------------------------------------ control
  /** The intro is over: the fight starts. */
  start(): void {
    this.toIdle(0.5);
  }

  stop(state: BossState): void {
    this.state = state;
    this.boss.jitter = 0;
    this.boss.warn(false);
    this.boss.dizzy(false);
    this.biteActive = false;
  }

  /** Harley hit him. Returns false if he could not be hurt. */
  hit(fromX: number): boolean {
    if (!this.vulnerable || this.boss.health <= 0) return false;
    this.boss.health--;
    this.boss.warn(false);
    this.boss.dizzy(false);
    this.biteActive = false;
    this.boss.flash();
    this.boss.squash.kick(-0.28);
    if (this.boss.health <= 0) {
      this.die(fromX);
      return true;
    }
    this.state = 'hurt';
    this.t = BOSS.hurt.stun;
    this.hurtInvuln = BOSS.hurt.invulnerable;
    const away: 1 | -1 = this.boss.x >= fromX ? 1 : -1;
    this.boss.faceTowards(fromX);
    this.boss.play('recover', true);
    const to = this.arena.clamp(this.boss.x + away * BOSS.hurt.knockback, BOSS.body.width / 2);
    const s = this.boss.sprite.scene;
    s.tweens.add({ targets: this.boss, x: to, duration: 260, ease: 'Quad.easeOut' });
    s.tweens.add({ targets: this.boss, lift: 22, duration: 130, yoyo: true, ease: 'Quad.easeOut' });
    return true;
  }

  private die(fromX: number): void {
    this.stop('dead');
    const s = this.boss.sprite.scene;
    const away: 1 | -1 = this.boss.x >= fromX ? 1 : -1;
    this.boss.faceTowards(fromX);
    this.boss.rage = false;
    this.boss.calmTint();
    s.tweens.add({ targets: this.boss, x: this.arena.clamp(this.boss.x + away * 70, BOSS.body.width / 2), duration: 380, ease: 'Quad.easeOut' });
    this.boss.play('death', true);
  }

  // ------------------------------------------------------------------ frame
  update(dt: number, h: Target): void {
    if (this.hurtInvuln > 0) this.hurtInvuln -= dt;
    if (this.biteCooldown > 0) this.biteCooldown -= dt;
    this.t -= dt;
    const b = this.boss;
    b.squash.update(dt);
    const dist = Math.abs(h.x - b.x);

    switch (this.state) {
      case 'intro':
      case 'dead':
      case 'gloat':
        break;

      case 'idle':
        b.faceTowards(h.x);
        if (this.t <= 0) this.decide(h, dist);
        break;

      case 'approach': {
        b.faceTowards(h.x);
        const step = b.facing * BOSS.walkSpeed * (this.rage ? 1.3 : 1) * dt;
        b.x = this.arena.clamp(b.x + step, BOSS.body.width / 2);
        if (dist < BOSS.bite.range - 10 && !h.blinking) this.toBiteWindup();
        else if (this.t <= 0) this.toIdle(0.2);
        break;
      }

      case 'windup':
        // trembling with anger in the crouch
        b.jitter = Math.floor(this.t * 40) % 2 ? 1.2 : -1.2;
        if (this.t <= 0) this.toCharge();
        break;

      case 'charge': {
        b.x += this.vx * dt;
        const hw = BOSS.body.width / 2;
        if (b.x <= this.arena.left + hw || b.x >= this.arena.right - hw) {
          b.x = this.arena.clamp(b.x, hw);
          this.hitWall = true;
          this.onWallSlam?.();
          this.afterCharge();
        } else if ((this.dir > 0 && b.x >= this.chargeStop) || (this.dir < 0 && b.x <= this.chargeStop)) {
          this.state = 'skid';
          this.t = 0.28;
          b.dust(5, this.dir);
          Sfx.play(b.sprite.scene, 'skid');
        }
        break;
      }

      case 'skid':
        this.vx *= Math.pow(0.0004, dt);
        b.x = this.arena.clamp(b.x + this.vx * dt, BOSS.body.width / 2);
        if (this.t <= 0) this.afterCharge();
        break;

      case 'recovery':
        if (this.t <= 0) {
          b.dizzy(false);
          this.toIdle(0.25);
        }
        break;

      case 'biteWindup':
        b.jitter = Math.floor(this.t * 40) % 2 ? 1 : -1;
        if (this.t <= 0) this.toBite();
        break;

      case 'bite':
        if (this.t <= 0) this.toBiteRecover();
        break;

      case 'biteRecover':
        if (this.t <= 0) this.toIdle(this.rage ? 0.2 : 0.35);
        break;

      case 'taunt':
        b.faceTowards(h.x);
        if (this.t <= 0) this.toIdle(0.15);
        break;

      case 'hurt':
        if (this.t <= 0) this.toIdle(this.rage ? 0.25 : 0.4);
        break;
    }
    b.update();
  }

  // ------------------------------------------------------------------ moves
  private decide(h: Target, dist: number): void {
    if (h.blinking) {
      // Harley was just hit: let him get back on his feet
      this.toIdle(0.3);
      return;
    }
    const r = this.rng();
    const tauntChance = this.rage ? BOSS.taunt.chanceRage : BOSS.taunt.chance;
    if (dist < BOSS.bite.range && this.biteCooldown <= 0) {
      if (r < 0.75 || this.lastMove === 'charge') this.toBiteWindup();
      else this.toWindup(); // backs off a little first
      return;
    }
    if (this.lastMove !== 'taunt' && dist > 220 && r < tauntChance) {
      this.toTaunt();
      return;
    }
    if (dist >= 230) {
      // a third charge in a row is replaced by walking up for a bite
      if (this.chargesInARow >= 2 && !this.rage) this.toApproach();
      else this.toWindup();
      return;
    }
    if (r < 0.5) this.toApproach();
    else this.toWindup();
  }

  private toIdle(think?: number): void {
    const T = BOSS.think;
    this.state = 'idle';
    this.t = think ?? Phaser.Math.FloatBetween(this.rage ? T.rageMin : T.min, this.rage ? T.rageMax : T.max);
    this.boss.jitter = 0;
    this.boss.play('idle');
  }

  private toApproach(): void {
    this.state = 'approach';
    this.t = 1.6;
    this.boss.play('run');
    this.lastMove = 'none';
    this.chargesInARow = 0;
  }

  private toWindup(again = false): void {
    const b = this.boss;
    this.state = 'windup';
    const C = BOSS.charge;
    this.t = again ? 0.45 : this.rage ? C.windupRage : C.windup;
    this.dir = b.facing;
    if (!again) {
      this.chargesLeft = this.rage ? 2 : 1;
      // backs off a little, crouched
      const to = this.arena.clamp(b.x - this.dir * C.backOff, BOSS.body.width / 2);
      b.sprite.scene.tweens.add({ targets: b, x: to, duration: 260, ease: 'Quad.easeOut' });
    }
    b.play('windup');
    b.warn(true);
    b.dust(3, -this.dir);
    Sfx.play(b.sprite.scene, 'growl');
  }

  private toCharge(target?: number): void {
    const b = this.boss;
    this.state = 'charge';
    this.hitWall = false;
    b.warn(false);
    b.jitter = 0;
    const C = BOSS.charge;
    this.vx = this.dir * (this.rage ? C.speedRage : C.speed);
    const aim = (target ?? this.aimX) + this.dir * C.overshoot;
    // always a real dash, even if Harley slipped behind him meanwhile
    this.chargeStop = this.dir > 0 ? Math.max(aim, b.x + 180) : Math.min(aim, b.x - 180);
    b.play('dash');
    b.squash.kick(-0.14); // long and low
    b.dust(5, -this.dir);
    Sfx.play(b.sprite.scene, 'whoosh');
    this.lastMove = 'charge';
    this.chargesInARow++;
  }

  /** Harley's x when the charge is launched (set by the scene each frame). */
  aimX = 0;

  private afterCharge(): void {
    const b = this.boss;
    this.chargesLeft--;
    if (this.chargesLeft > 0 && !this.hitWall) {
      // rage: turns round and charges again (shorter warning, still announced)
      this.dir = this.dir > 0 ? -1 : 1;
      b.face(this.dir);
      this.toWindup(true);
      return;
    }
    const C = BOSS.charge;
    this.state = 'recovery';
    this.t = this.hitWall ? C.wallRecovery : this.rage ? C.recoveryRage : C.recovery;
    this.vx = 0;
    b.play('pant');
    b.dizzy(true);
  }

  private toBiteWindup(): void {
    const b = this.boss;
    this.state = 'biteWindup';
    this.t = this.rage ? BOSS.bite.windupRage : BOSS.bite.windup;
    this.dir = b.facing;
    b.play('windup');
    b.warn(true, '#ffd166');
    Sfx.play(b.sprite.scene, 'growl', { pitch: 1.3 });
    this.lastMove = 'bite';
    this.chargesInARow = 0;
  }

  private toBite(): void {
    const b = this.boss;
    this.state = 'bite';
    this.t = BOSS.bite.active + 0.12;
    b.warn(false);
    b.jitter = 0;
    b.play('strike', true);
    b.squash.kick(0.12);
    const to = this.arena.clamp(b.x + this.dir * BOSS.bite.lunge, BOSS.body.width / 2);
    const s = b.sprite.scene;
    s.tweens.add({ targets: b, x: to, duration: 150, ease: 'Quad.easeOut' });
    s.time.delayedCall(60, () => {
      if (this.state !== 'bite') return;
      this.biteActive = true;
      Sfx.play(s, 'snap');
    });
    s.time.delayedCall(60 + BOSS.bite.active * 1000, () => (this.biteActive = false));
  }

  private toBiteRecover(): void {
    this.state = 'biteRecover';
    this.biteActive = false;
    this.t = BOSS.bite.recovery;
    this.biteCooldown = BOSS.bite.cooldown;
    this.boss.play('recover', true);
  }

  private toTaunt(): void {
    const b = this.boss;
    this.state = 'taunt';
    this.t = BOSS.taunt.duration;
    this.lastMove = 'taunt';
    this.chargesInARow = 0;
    b.play('idle');
    // flexes: two little hops
    b.sprite.scene.tweens.add({ targets: b, lift: 12, duration: 140, yoyo: true, repeat: 1, delay: 150, ease: 'Quad.easeOut' });
    this.onTaunt?.();
  }

  /** The fight is lost for Harley: the chihuahua shows off. */
  gloat(): void {
    this.stop('gloat');
    this.boss.jitter = 0;
    this.boss.play('idle');
  }
}
