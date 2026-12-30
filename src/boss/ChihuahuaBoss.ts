import Phaser from 'phaser';
import { BOSS, BOSS_ASSETS } from '../config/boss';
import { FONT } from '../config/gameConfig';
import { speechBubble } from '../ui/SpeechBubble';
import { Squash } from '../utils/Squash';
import { BOSS_DEPTH, type BossArena } from './BossArena';

/**
 * Animations, all cut from the four rows of the provided sheet (no invented
 * frame): idle, run and death are the full rows; the attack row is played whole
 * ('attack') or in its three parts: crouch (anticipation), lunge with the jaws
 * open (strike), landing (recovery). 'pant' and 'dash' are idle / run at other speeds.
 */
export type ChiAnim = 'idle' | 'pant' | 'run' | 'dash' | 'attack' | 'windup' | 'strike' | 'recover' | 'death';

const ANIMS: Record<ChiAnim, { frames: number[]; fps: number; loop: boolean }> = (() => {
  const A = BOSS_ASSETS.manifest.chihuahua.animations;
  const row = (a: keyof typeof A) => Array.from({ length: A[a].frames }, (_, i) => A[a].start + i);
  const at = A.attack.start;
  return {
    idle: { frames: row('idle'), fps: 7, loop: true },
    pant: { frames: row('idle'), fps: 3.5, loop: true },
    run: { frames: row('run'), fps: 13, loop: true },
    dash: { frames: row('run'), fps: 20, loop: true },
    attack: { frames: row('attack'), fps: 10, loop: false },
    windup: { frames: [at, at + 1], fps: 5, loop: true },
    strike: { frames: [at + 2, at + 3], fps: 10, loop: false },
    recover: { frames: [at + 4, at + 5], fps: 5, loop: false },
    death: { frames: row('death'), fps: 5, loop: false },
  };
})();

export function registerChihuahuaAnimations(scene: Phaser.Scene): void {
  for (const [name, a] of Object.entries(ANIMS)) {
    const key = `chi:${name}`;
    if (scene.anims.exists(key)) continue;
    scene.anims.create({
      key,
      frames: a.frames.map((f) => ({ key: BOSS_ASSETS.chihuahua, frame: f })),
      frameRate: a.fps,
      repeat: a.loop ? -1 : 0,
    });
  }
}

/**
 * The chihuahua's body on screen: sprite, shadow, facing, hitbox and every
 * visual feedback (stars, "!", speech bubbles, flashes). Its behaviour lives
 * in ChihuahuaAI.
 */
export class ChihuahuaBoss {
  readonly sprite: Phaser.GameObjects.Sprite;
  private shadow: Phaser.GameObjects.Ellipse;
  private stars?: Phaser.GameObjects.Container;
  private alert?: Phaser.GameObjects.Text;
  private bubbleBox?: Phaser.GameObjects.Container;
  facing: 1 | -1 = -1;
  health = BOSS.maxHealth;
  readonly maxHealth = BOSS.maxHealth;
  /** Height above the floor (hops, jumping off the couch). */
  lift = 0;
  /** Anim currently requested (read by the tests). */
  current: ChiAnim = 'idle';

  constructor(private scene: Phaser.Scene, private arena: BossArena, x: number) {
    registerChihuahuaAnimations(scene);
    const M = BOSS_ASSETS.manifest.chihuahua;
    this.x = x;
    this.sprite = scene.add.sprite(x, arena.groundY, BOSS_ASSETS.chihuahua, M.animations.idle.start).setDepth(BOSS_DEPTH.boss);
    this.sprite.setScale(this.baseScale);
    this.shadow = arena.shadow(BOSS.body.width * 1.25);
    this.face(-1);
    this.play('idle');
  }

  /** Logical position (feet centre). The sprite adds a small trembling offset. */
  x: number;
  jitter = 0;
  /** Visual squash & stretch (hits, landings, bites). */
  readonly squash = new Squash(420, 17);
  private readonly baseScale = BOSS.height / BOSS_ASSETS.manifest.chihuahua.standing.height;

  /** Visual size (world px) of a standing frame. */
  get visualHeight(): number {
    return BOSS.height;
  }

  /** The sheet looks right; the collar-based anchor is mirrored with the picture. */
  face(dir: 1 | -1): void {
    this.facing = dir;
    const a = BOSS_ASSETS.manifest.chihuahua.anchor;
    this.sprite.setFlipX(dir < 0).setOrigin(dir < 0 ? 1 - a.x : a.x, a.y);
  }

  faceTowards(x: number): void {
    if (Math.abs(x - this.x) > 4) this.face(x > this.x ? 1 : -1);
  }

  play(name: ChiAnim, restart = false): void {
    this.current = name;
    const key = `chi:${name}`;
    if (!restart && this.sprite.anims.currentAnim?.key === key && this.sprite.anims.isPlaying) return;
    this.sprite.play(key);
  }

  /** Body hitbox (world): the muscular trunk, without the tail and the ears. */
  get body(): Phaser.Geom.Rectangle {
    const b = BOSS.body;
    const cx = this.x - this.facing * 10;
    return new Phaser.Geom.Rectangle(cx - b.width / 2, this.arena.groundY - this.lift - b.height, b.width, b.height);
  }

  /** x of the snout (front of the body). */
  get front(): number {
    return this.x + this.facing * 32;
  }

  get top(): number {
    return this.arena.groundY - this.lift - BOSS.body.height;
  }

  update(): void {
    this.sprite.setPosition(this.x + this.jitter, this.arena.groundY - this.lift).setScale(this.baseScale * this.squash.x, this.baseScale * this.squash.y);
    const s = Phaser.Math.Clamp(1 - this.lift / 220, 0.4, 1);
    this.shadow.setPosition(this.x - this.facing * 8, this.arena.groundY + 2).setScale(s).setAlpha(0.28 * s);
    const headY = this.sprite.y - BOSS.height - 4;
    this.stars?.setPosition(this.x + this.facing * 14, headY);
    this.alert?.setPosition(this.x + this.facing * 20, headY - 14);
    if (this.bubbleBox) {
      // above the head, kept inside the view
      const hw = (this.bubbleBox.getData('w') as number) / 2 + 6;
      const bh = this.bubbleBox.getData('h') as number;
      this.bubbleBox.setPosition(Phaser.Math.Clamp(this.x, hw, this.arena.width - hw), headY - bh / 2 - 12);
    }
  }

  // ------------------------------------------------------------------ feedback
  /** Dizzy stars turning above the head (out of breath / stunned = vulnerable). */
  dizzy(on: boolean): void {
    if (!on) {
      this.stars?.destroy();
      this.stars = undefined;
      return;
    }
    if (this.stars) return;
    const parts = [0, 1, 2].map((i) =>
      this.scene.add.text(0, 0, '★', { fontFamily: FONT, fontSize: '15px', color: i === 1 ? '#fff3a0' : '#ffd166', stroke: '#2b2340', strokeThickness: 3 }).setOrigin(0.5),
    );
    this.stars = this.scene.add.container(0, 0, parts).setDepth(BOSS_DEPTH.effects);
    const st = { a: 0 };
    this.scene.tweens.add({
      targets: st,
      a: Math.PI * 2,
      duration: 900,
      repeat: -1,
      onUpdate: () => parts.forEach((p, i) => p.setPosition(Math.cos(st.a + (i * Math.PI * 2) / 3) * 22, Math.sin(st.a + (i * Math.PI * 2) / 3) * 7)),
    });
  }

  /** Big "!" above the head: an attack is coming. */
  warn(on: boolean, color = '#ff5d5d'): void {
    this.alert?.destroy();
    this.alert = undefined;
    if (!on) return;
    // the warning must stay readable: it replaces what she was saying
    this.bubbleBox?.destroy();
    this.bubbleBox = undefined;
    this.alert = this.scene.add
      .text(0, 0, '!', { fontFamily: FONT, fontSize: '34px', fontStyle: 'bold', color, stroke: '#2b2340', strokeThickness: 6 })
      .setOrigin(0.5, 1)
      .setDepth(BOSS_DEPTH.bubbles);
    this.scene.tweens.add({ targets: this.alert, scale: { from: 1.6, to: 1 }, duration: 180, ease: 'Back.easeOut' });
    this.scene.tweens.add({ targets: this.alert, angle: { from: -8, to: 8 }, duration: 90, yoyo: true, repeat: -1 });
  }

  /** Speech bubble above the head. */
  say(text: string, duration = 1600): void {
    this.bubbleBox?.destroy();
    const box = speechBubble(this.scene, text).setDepth(BOSS_DEPTH.bubbles);
    this.bubbleBox = box;
    this.update();
    box.setScale(0.4);
    this.scene.tweens.add({ targets: box, scale: 1, duration: 200, ease: 'Back.easeOut' });
    this.scene.time.delayedCall(duration, () => {
      if (this.bubbleBox !== box) return;
      this.bubbleBox = undefined;
      this.scene.tweens.add({ targets: box, alpha: 0, duration: 200, onComplete: () => box.destroy() });
    });
  }

  /** Text of the bubble on screen (tests). */
  get saying(): string | null {
    return (this.bubbleBox?.getData('text') as string | undefined)?.replace(/\u200C/g, '') ?? null;
  }

  /** Short white flash (hit). */
  flash(): void {
    const s = this.sprite;
    s.setTintFill(0xffffff);
    this.scene.time.delayedCall(70, () => s.clearTint());
    this.scene.time.delayedCall(140, () => s.setTintFill(0xffffff));
    this.scene.time.delayedCall(210, () => this.calmTint());
  }

  /** Red tint while enraged (second phase). */
  rage = false;

  calmTint(): void {
    if (this.rage) this.sprite.setTint(0xffc4b8);
    else this.sprite.clearTint();
  }

  /** Dust puffs at the feet (charge start, skid, landing). */
  dust(n = 4, dir = 0): void {
    for (let i = 0; i < n; i++) {
      const p = this.scene.add.image(this.x - this.facing * 20 + Phaser.Math.Between(-14, 14), this.arena.groundY - 4, 'soft_glow').setTint(0xd8cfc4).setAlpha(0.75).setScale(0.12).setDepth(BOSS_DEPTH.effects - 1);
      this.scene.tweens.add({
        targets: p,
        x: p.x + (dir || -this.facing) * Phaser.Math.Between(10, 40),
        y: p.y - Phaser.Math.Between(8, 26),
        scale: 0.32,
        alpha: 0,
        duration: Phaser.Math.Between(380, 600),
        onComplete: () => p.destroy(),
      });
    }
  }

  destroy(): void {
    this.dizzy(false);
    this.warn(false);
    this.bubbleBox?.destroy();
    this.shadow.destroy();
    this.sprite.destroy();
  }
}
