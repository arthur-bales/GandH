import Phaser from 'phaser';
import { Sfx } from '../audio/Sfx';
import { BOSS, HARLEY_ATTACK } from '../config/boss';
import { FONT } from '../config/gameConfig';
import type { Dog } from '../characters/Dog';
import type { InputFrame } from '../input/InputManager';
import { lightFlash } from '../render/Stage';
import { hitStop } from '../utils/hitStop';
import { BOSS_DEPTH, type BossArena } from './BossArena';
import type { ChihuahuaAI } from './ChihuahuaAI';
import type { ChihuahuaBoss } from './ChihuahuaBoss';

const WORDS = ['PAF !', 'BAM !', 'WOUF !', 'POK !', 'VLAN !'];

/**
 * Rules of the fight between Harley and the boss:
 *  - Harley's attack is his bark (B / ABOYER, the existing ability): a sound
 *    blast just in front of him. Jumping on the chihuahua's head works too.
 *    Both only hurt him while he is vulnerable (out of breath, recovering from
 *    a bite, taunting); otherwise he shrugs it off.
 *  - The charging body and the closing jaws hurt Harley (1 heart), unless he
 *    is blinking from a previous hit.
 */
export class BossFightController {
  private barkCooldown = 0;
  /** A bark asked for just before the previous one ends still comes out (s left). */
  private barkAsked = 0;
  private stompCooldown = 0;
  private shrugCooldown = 0;
  /** Harley's hits that landed / hearts Harley lost (end screen). */
  landed = 0;
  taken = 0;
  enabled = false;
  onBossHit?: (hp: number) => void;
  onBossDefeated?: () => void;
  onHarleyHit?: (hp: number) => void;
  onHarleyDown?: () => void;

  constructor(
    private scene: Phaser.Scene,
    private arena: BossArena,
    private harley: Dog,
    private boss: ChihuahuaBoss,
    private ai: ChihuahuaAI,
  ) {}

  private readonly rect = new Phaser.Geom.Rectangle();

  private get harleyRect(): Phaser.Geom.Rectangle {
    const b = this.harley.body;
    return this.rect.setTo(b.x + 4, b.y + 4, b.width - 8, b.height - 4);
  }

  update(dt: number, input: InputFrame): void {
    this.barkCooldown -= dt;
    this.stompCooldown -= dt;
    this.shrugCooldown -= dt;
    if (!this.enabled) return;
    const h = this.harley;
    this.barkAsked = input.barkPressed ? HARLEY_ATTACK.buffer : this.barkAsked - dt;
    if (this.barkAsked > 0 && this.barkCooldown <= 0 && h.controlsEnabled && !h.dead) this.bark();

    const hr = this.harleyRect;
    const bb = this.boss.body;
    // --- jump on the head
    const falling = h.body.velocity.y > 60;
    const overlapX = hr.right > bb.x + 8 && hr.x < bb.right - 8;
    if (falling && overlapX && this.stompCooldown <= 0 && h.body.bottom >= bb.y - 6 && h.body.bottom <= bb.y + 22 && this.ai.state !== 'dead') {
      this.stompCooldown = 0.3;
      if (this.ai.vulnerable && this.ai.hit(h.x)) {
        h.bounce(HARLEY_ATTACK.stompBounce);
        h.squash.kick(0.2);
        this.landHit(bb.centerX, bb.y + 6);
      } else {
        h.bounce(HARLEY_ATTACK.stompBounce * 0.75);
        h.squash.kick(0.14);
        this.boss.squash.kick(-0.1);
        Sfx.play(this.scene, 'bounce', { pitch: 1.2 });
        if (!this.ai.busyAttacking) this.shrug();
      }
      return;
    }
    // --- charge / bite
    const zone = this.ai.dangerZone;
    if (zone && Phaser.Geom.Intersects.RectangleToRectangle(zone, hr) && !h.isInvulnerable && this.stompCooldown <= 0) {
      if (h.hurt(this.boss.x)) {
        this.taken++;
        Sfx.play(this.scene, 'hurt');
        this.scene.cameras.main.flash(140, 255, 90, 90);
        this.scene.cameras.main.shake(140, 0.006);
        hitStop(this.scene, 80);
        this.popWord('Aïe !', h.x, h.y - 70, '#ff6b6b');
        this.onHarleyHit?.(h.health);
        if (h.health <= 0) this.onHarleyDown?.();
      }
    }
  }

  /** Harley barks: a short-range blast in front of him. */
  private bark(): void {
    const h = this.harley;
    if (!h.bark()) return;
    // turns toward the chihuahua when he is near: no need to aim precisely
    if (Math.abs(this.boss.x - h.x) < HARLEY_ATTACK.reach * 1.8) {
      h.facing = this.boss.x >= h.x ? 1 : -1;
      h.setFlipX(h.facing < 0);
    }
    this.barkAsked = 0;
    this.barkCooldown = HARLEY_ATTACK.cooldown;
    Sfx.play(this.scene, 'bark');
    h.body.setVelocityX(h.facing * HARLEY_ATTACK.lunge);
    h.squash.kick(-0.08);
    const dir = h.facing;
    this.scene.time.delayedCall(HARLEY_ATTACK.delay * 1000, () => {
      if (!h.active || h.dead) return;
      const mouthX = h.x + dir * 30;
      const mouthY = h.y - 34;
      this.blastFx(mouthX, mouthY, dir);
      const x0 = dir > 0 ? h.x + 10 : h.x - 10 - HARLEY_ATTACK.reach;
      const zone = new Phaser.Geom.Rectangle(x0, h.y - 80, HARLEY_ATTACK.reach, 84);
      if (!this.enabled || !Phaser.Geom.Intersects.RectangleToRectangle(zone, this.boss.body)) return;
      if (this.ai.hit(h.x)) this.landHit(this.boss.body.centerX, this.boss.body.y + 10);
      else if (!this.ai.busyAttacking && this.ai.state !== 'dead' && !this.ai.isInvulnerable) this.shrug();
    });
  }

  /** Not vulnerable: he shrugs it off (rate-limited line). */
  private shrug(): void {
    if (this.shrugCooldown > 0) return;
    this.shrugCooldown = 2.2;
    this.boss.say(Phaser.Utils.Array.GetRandom(['Même pas mal !', 'Hé ! Ça chatouille !', 'C’est tout ?']), 1100);
  }

  private landHit(x: number, y: number): void {
    this.landed++;
    Sfx.play(this.scene, 'hit');
    this.scene.time.delayedCall(70, () => Sfx.play(this.scene, 'yelp'));
    // the last blow holds longer
    const ko = this.boss.health <= 0;
    hitStop(this.scene, ko ? 220 : 90);
    this.scene.cameras.main.shake(ko ? 320 : 110, ko ? 0.011 : 0.005);
    if (ko) this.scene.time.delayedCall(60, () => Sfx.play(this.scene, 'bonk'));
    this.popWord(Phaser.Utils.Array.GetRandom(WORDS), x, y - 30, '#ffd166', true);
    lightFlash(this.scene, x, y, 0xffd890, ko ? 420 : 240, 1, ko ? 900 : 380);
    // little stars burst
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const s = this.scene.add.text(x, y, '★', { fontFamily: FONT, fontSize: '14px', color: i % 2 ? '#fff3a0' : '#ffb347', stroke: '#2b2340', strokeThickness: 3 }).setOrigin(0.5).setDepth(BOSS_DEPTH.effects);
      this.scene.tweens.add({ targets: s, x: x + Math.cos(a) * 52, y: y + Math.sin(a) * 34, alpha: 0, scale: 0.5, duration: 480, ease: 'Cubic.easeOut', onComplete: () => s.destroy() });
    }
    const hp = this.boss.health;
    this.onBossHit?.(hp);
    if (hp <= 0) this.onBossDefeated?.();
  }

  /** "WOUF !" sound wave out of Harley's mouth. */
  private blastFx(x: number, y: number, dir: number): void {
    for (let i = 0; i < 3; i++) {
      const g = this.scene.add.graphics().setDepth(BOSS_DEPTH.effects);
      g.lineStyle(3, 0xffffff, 0.9).beginPath().arc(0, 0, 14, -0.7, 0.7).strokePath();
      g.setPosition(x, y).setScale(dir, 1);
      this.scene.tweens.add({
        targets: g,
        x: x + dir * (40 + i * 26),
        scaleX: dir * (1.6 + i * 0.5),
        scaleY: 1.6 + i * 0.5,
        alpha: 0,
        duration: 300,
        delay: i * 60,
        onComplete: () => g.destroy(),
      });
    }
    this.popWord('WOUF !', x + dir * 36, y - 16, '#ffffff', false, 12);
  }

  /** Comic word popping up and fading. */
  popWord(text: string, x: number, y: number, color: string, big = false, size?: number): void {
    x = Phaser.Math.Clamp(x, 50, this.arena.width - 50); // never cut by the screen edge
    const t = this.scene.add
      .text(x, y, text, { fontFamily: FONT, fontSize: `${size ?? (big ? 26 : 16)}px`, fontStyle: 'bold', color, stroke: '#2b2340', strokeThickness: big ? 6 : 4 })
      .setOrigin(0.5)
      .setDepth(BOSS_DEPTH.bubbles)
      .setAngle(Phaser.Math.Between(-10, 10));
    this.scene.tweens.add({ targets: t, scale: { from: 0.4, to: 1 }, duration: 160, ease: 'Back.easeOut' });
    this.scene.tweens.add({ targets: t, y: y - 26, alpha: 0, delay: big ? 420 : 300, duration: 380, onComplete: () => t.destroy() });
  }

  /** Damage numbers of the end screen. */
  get stats(): { landed: number; taken: number } {
    return { landed: this.landed, taken: this.taken };
  }

  /** Max health of the boss (HUD). */
  get bossMax(): number {
    return BOSS.maxHealth;
  }

  /** Harley stays inside the walls (the world bounds do it; kept for safety after tweens). */
  clampHarley(): void {
    const h = this.harley;
    const x = this.arena.clamp(h.x, h.body.width / 2);
    if (x !== h.x) h.x = x;
  }
}
