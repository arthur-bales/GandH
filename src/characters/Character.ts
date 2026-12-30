import Phaser from 'phaser';
import { Sfx } from '../audio/Sfx';
import { CHARACTERS, type Ability, type CharacterDefinition, type CharacterId } from '../config/characters';
import { SPRITE_MANIFESTS, textureKey, type AnimName } from '../config/animations';
import { DEPTH, FONT } from '../config/gameConfig';
import { AnimationController } from './AnimationController';
import { registerCharacterAnimations } from './animationRegistry';
import { bus, EV } from '../core/events';
import type { InputFrame } from '../input/InputManager';
import { NO_INPUT } from '../input/InputManager';
import { Squash } from '../utils/Squash';
import type { Fx } from '../utils/Fx';

/** After a take-off the ground is ignored this long (s): on a fast screen a frame can go by without a physics step. */
const TAKE_OFF_LOCK = 0.05;
/** Falls slower than this land silently (px/s): walking down a small edge. */
const SOFT_LANDING = 260;
/** Frames of the run animation (from 1) where a foot touches the ground. */
const FOOTFALLS: Record<CharacterId, number[]> = { human: [1, 5], dog: [3, 6] };

/**
 * Base playable character: platformer movement (acceleration, coyote time,
 * jump buffering, variable jump height), ground detection, animation driving.
 * Abilities are implemented by the systems that use them (InteractionSystem…).
 */
export class Character extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;

  readonly def: CharacterDefinition;
  readonly anim: AnimationController;
  /** True when no spritesheet exists: the character is shown as its debug hitbox only. */
  readonly debugBodyOnly: boolean;

  facing: 1 | -1 = 1;
  isControlled = false;
  /** Seconds of "pushing" state left (sticky, set while in contact with a pushed crate). */
  pushTime = 0;

  private gravity = 0;
  private jumpVelocity = 0;
  private coyote = 0;
  private buffer = 0;
  /** Wall-clock time (ms) at which the character left the ground; -1 while grounded. */
  private airStart = -1;
  private wasOnGround = false;
  private jumpCutDone = false;
  private airJumpsLeft = 0;
  /** Set by launch() (bounce pads): no jump cut until the apex, animation shows a jump. */
  private launching = false;
  private launchedThisFrame = false;
  private takeOffLock = 0;
  /** Fall speed of the previous frame (strength of the landing). */
  private fallSpeed = 0;
  private skidCooldown = 0;
  private flashLeft = 0;
  /** Visual squash & stretch (drawn by BodySmoother, the hitbox never changes). */
  readonly squash = new Squash();
  /** Dust under the feet, given by the scene. */
  fx?: Fx;
  private invulnerable = 0;
  health: number;
  /** True during the death animation: locomotion animations are frozen. */
  dead = false;
  private label?: Phaser.GameObjects.Text;
  /** Disabled while dying / respawning. */
  controlsEnabled = true;

  constructor(scene: Phaser.Scene, id: CharacterId, x: number, y: number) {
    const manifest = SPRITE_MANIFESTS[id];
    const def = CHARACTERS[id];
    const idleTex = textureKey(id, 'idle');
    const hasSprites = scene.textures.exists(idleTex);
    const tex = hasSprites ? idleTex : Character.ensureDebugTexture(scene, def);
    super(scene, x, y, tex, 0);
    this.def = def;
    this.health = def.maxHealth;
    this.debugBodyOnly = !hasSprites;

    scene.add.existing(this);
    scene.physics.add.existing(this);

    if (hasSprites) {
      this.setOrigin(manifest.anchor.x, manifest.anchor.y);
      this.setScale(def.displayScale);
      const bw = def.body.width / def.displayScale;
      const bh = def.body.height / def.displayScale;
      this.body.setSize(bw, bh, false);
      this.body.setOffset(manifest.frameWidth * manifest.anchor.x - bw / 2, manifest.frameHeight * manifest.anchor.y - bh);
    } else {
      console.warn(`[character] ${id}: no spritesheet found — showing its debug hitbox only (no placeholder art).`);
      this.setOrigin(0.5, 1);
      this.body.setSize(def.body.width, def.body.height, false);
      this.label = scene.add
        .text(x, y, `${def.displayName.toUpperCase()}\n(spritesheets\nà venir)`, {
          fontFamily: FONT,
          fontSize: '11px',
          color: '#1d4f8a',
          align: 'center',
        })
        .setOrigin(0.5, 0.5);
    }

    this.anim = new AnimationController(this, id, registerCharacterAnimations(scene, id));
    this.body.setCollideWorldBounds(true);
    this.recomputeJumpPhysics();
    this.setDepth(DEPTH.inactiveCharacter);
    this.on(Phaser.Animations.Events.ANIMATION_UPDATE, (anim: Phaser.Animations.Animation, frame: Phaser.Animations.AnimationFrame) => {
      if (anim.key === `${id}:run` && FOOTFALLS[id].includes(frame.index)) this.footfall();
    });
  }

  /** A paw / shoe touches the ground, in time with the run animation. */
  private footfall(): void {
    const speed = Math.abs(this.body.velocity.x) / this.def.movement.maxSpeed;
    if (!this.onGround || speed < 0.4) return;
    this.fx?.dust(this.x - this.facing * this.def.body.width * 0.35, this.y, 2, -this.facing * 45 * speed);
    if (this.isControlled) Sfx.play(this.scene, 'step', { pitch: this.id === 'human' ? 0.85 : 1.25, volume: 0.5 + 0.3 * speed });
  }

  get id(): CharacterId {
    return this.def.id;
  }

  has(ability: Ability): boolean {
    return this.def.abilities.includes(ability);
  }

  get onGround(): boolean {
    return this.takeOffLock <= 0 && (this.body.blocked.down || this.body.touching.down);
  }

  /** Derive gravity and take-off velocity from jump height + time to apex. */
  recomputeJumpPhysics(): void {
    const m = this.def.movement;
    this.gravity = (2 * m.jumpHeight) / (m.timeToApex * m.timeToApex);
    this.jumpVelocity = this.gravity * m.timeToApex;
    this.body.setGravityY(this.gravity);
    this.body.setMaxVelocity(10000, m.maxFallSpeed);
  }

  private static ensureDebugTexture(scene: Phaser.Scene, def: CharacterDefinition): string {
    const key = `debugbody_${def.id}`;
    if (!scene.textures.exists(key)) {
      const g = scene.make.graphics({ x: 0, y: 0 }, false);
      g.fillStyle(def.uiColor, 0.25).fillRect(0, 0, def.body.width, def.body.height);
      g.lineStyle(2, def.uiColor, 1).strokeRect(1, 1, def.body.width - 2, def.body.height - 2);
      g.generateTexture(key, def.body.width, def.body.height);
      g.destroy();
    }
    return key;
  }

  setActiveCharacter(active: boolean): void {
    this.isControlled = active;
    this.setDepth(active ? DEPTH.activeCharacter : DEPTH.inactiveCharacter);
  }

  /** Main per-frame update. Inactive characters receive NO_INPUT and simply settle. */
  step(input: InputFrame, dt: number): void {
    const m = this.def.movement;
    const body = this.body;
    const inp = this.controlsEnabled ? input : NO_INPUT;
    this.takeOffLock -= dt;
    const onGround = this.onGround;
    const locked = this.anim.movementLocked;
    const moveX = locked ? 0 : inp.moveX;

    // --- timers --------------------------------------------------------
    if (onGround) {
      this.coyote = m.coyoteTime;
      this.airJumpsLeft = m.allowDoubleJump ? 1 : 0;
      this.jumpCutDone = false;
    } else {
      this.coyote -= dt;
    }
    // (a jump asked for at the very end of a bark, a dig… is remembered too)
    if (inp.jumpPressed) this.buffer = m.jumpBuffer;
    else this.buffer -= dt;
    if (this.invulnerable > 0) {
      this.invulnerable -= dt;
      this.setAlpha(this.invulnerable > 0 && Math.floor(this.invulnerable * 20) % 2 === 0 ? 0.4 : 1);
    }
    if (this.flashLeft > 0) {
      this.flashLeft -= dt;
      if (this.flashLeft <= 0) this.clearTint();
    }

    // --- horizontal ----------------------------------------------------
    const pushing = this.pushTime > 0 && moveX !== 0;
    const maxSpeed = m.maxSpeed * (pushing ? m.pushSpeedFactor || 1 : 1);
    let vx = body.velocity.x;
    if (moveX !== 0) {
      let accel = m.acceleration * (onGround ? 1 : m.airControl);
      if (Math.sign(vx) !== moveX && vx !== 0) {
        accel *= m.turnMultiplier;
        this.skid(vx, onGround);
      }
      vx = Phaser.Math.Clamp(vx + moveX * accel * dt, -maxSpeed, maxSpeed);
      this.facing = moveX;
    } else {
      const decel = m.deceleration * (onGround ? 1 : m.airControl * 0.5) * dt;
      vx = Math.abs(vx) <= decel ? 0 : vx - Math.sign(vx) * decel;
    }
    body.setVelocityX(vx);
    this.setFlipX(this.facing < 0);

    this.skidCooldown -= dt;

    // --- jump ----------------------------------------------------------
    let jumped = false;
    if (this.buffer > 0 && !locked) {
      if (this.coyote > 0) {
        jumped = true;
      } else if (this.airJumpsLeft > 0) {
        this.airJumpsLeft--;
        jumped = true;
      }
      if (jumped) {
        Sfx.play(this.scene, 'jump', { pitch: this.id === 'human' ? 0.8 : 1.15 });
        body.setVelocityY(-this.jumpVelocity);
        this.buffer = 0;
        this.coyote = 0;
        this.takeOffLock = TAKE_OFF_LOCK;
        this.jumpCutDone = false;
        this.squash.kick(0.17);
        this.fx?.dust(this.x, this.y, 5, -this.facing * 40);
      }
    }
    if (this.launchedThisFrame) {
      jumped = true;
      this.launchedThisFrame = false;
      this.coyote = 0;
      this.takeOffLock = TAKE_OFF_LOCK;
    }
    if (this.launching && body.velocity.y >= 0) {
      this.launching = false;
      body.setMaxVelocity(10000, m.maxFallSpeed);
    }
    // variable jump height: releasing early cuts the ascent
    if (!inp.jumpHeld && body.velocity.y < 0 && !this.jumpCutDone && !onGround && !this.launching) {
      body.setVelocityY(body.velocity.y * m.jumpCutMultiplier);
      this.jumpCutDone = true;
    }
    // heavier gravity while falling
    body.setGravityY(body.velocity.y > 0 ? this.gravity * m.fallGravityMultiplier : this.gravity);

    // --- landing / animation ------------------------------------------
    const now = this.scene.time.now;
    if (!onGround && this.airStart < 0) this.airStart = now;
    if (onGround && !this.wasOnGround) {
      const airSeconds = this.airStart >= 0 ? (now - this.airStart) / 1000 : 0;
      if (airSeconds >= this.def.landingMinAirTime && !jumped) this.anim.playAction('landing');
      this.airStart = -1;
      if (!jumped) this.touchDown(this.fallSpeed);
    }
    this.wasOnGround = onGround && !jumped;
    this.fallSpeed = Math.max(0, body.velocity.y);

    if (!this.dead) this.anim.update(
      { onGround: onGround && !jumped, vx, vy: jumped ? -1 : body.velocity.y, maxSpeed: m.maxSpeed },
      moveX !== 0,
      jumped,
    );

    if (this.label) this.label.setPosition(this.x, this.y - this.def.body.height / 2);
    this.pushTime -= dt;
  }

  /** Turning back at full speed: the feet scrape the ground. */
  private skid(vx: number, onGround: boolean): void {
    if (!onGround || this.skidCooldown > 0 || Math.abs(vx) < this.def.movement.maxSpeed * 0.6) return;
    this.skidCooldown = 0.25;
    this.fx?.dust(this.x + Math.sign(vx) * this.def.body.width * 0.4, this.y, 5, Math.sign(vx) * 90);
  }

  /** Feet back on the ground: the harder the fall, the stronger the squash, the dust and the thud. */
  private touchDown(fallSpeed: number): void {
    if (fallSpeed < SOFT_LANDING) return;
    const k = Phaser.Math.Clamp((fallSpeed - SOFT_LANDING) / (this.def.movement.maxFallSpeed - SOFT_LANDING), 0, 1);
    this.squash.kick(-0.1 - 0.13 * k);
    this.fx?.land(this.x, this.y, this.def.body.width / 2, k);
    Sfx.play(this.scene, 'thud', { pitch: this.id === 'human' ? 0.9 : 1.3, volume: 0.25 + 0.35 * k });
  }

  /** Thrown up by a blow or a rebound: full height, whether the jump button is held or not. */
  bounce(vy: number): void {
    this.body.setVelocityY(-vy);
    this.jumpCutDone = true;
    this.coyote = 0;
    this.takeOffLock = TAKE_OFF_LOCK;
  }

  /** Short flash (hit). */
  flash(): void {
    this.setTintFill(0xffffff);
    this.flashLeft = 0.07;
  }

  /** Throws the character `height` px up (bounce pad), whatever the jump button does. */
  launch(height: number): void {
    const v = Math.sqrt(2 * this.gravity * height);
    this.body.setMaxVelocity(10000, Math.max(this.def.movement.maxFallSpeed, v));
    this.body.setVelocityY(-v);
    Sfx.play(this.scene, 'bounce');
    this.launching = true;
    this.squash.kick(0.24);
    this.launchedThisFrame = true;
    this.buffer = 0;
  }

  /** Plays a contextual animation (bark, dig…). */
  playAction(name: AnimName, onComplete?: () => void): boolean {
    return this.anim.playAction(name, onComplete);
  }

  /** Hit by a hazard. Returns true if damage was taken (false while invulnerable). */
  hurt(fromX: number): boolean {
    if (this.invulnerable > 0 || this.dead) return false;
    this.takeDamage(1);
    this.invulnerable = 1.2;
    this.flash();
    this.squash.kick(-0.16);
    if (this.health > 0) {
      const dir = Math.sign(this.x - fromX) || -this.facing;
      this.body.setVelocityX(dir * 260);
      this.bounce(320);
      this.playAction('hurt');
    }
    return true;
  }

  takeDamage(n = 1): void {
    this.health = Math.max(0, this.health - n);
    bus.emit(EV.healthChanged, this.id, this.health, this.def.maxHealth);
  }

  restoreHealth(): void {
    this.health = this.def.maxHealth;
    bus.emit(EV.healthChanged, this.id, this.health, this.def.maxHealth);
  }

  clearBlink(): void {
    this.invulnerable = 0;
    this.setAlpha(1);
  }

  /** Short invulnerability with blinking (after a respawn). */
  hurtBlink(): void {
    this.invulnerable = 1.2;
  }

  get isInvulnerable(): boolean {
    return this.invulnerable > 0;
  }

  teleport(x: number, y: number): void {
    this.body.reset(x, y);
    this.launching = false;
    this.body.setMaxVelocity(10000, this.def.movement.maxFallSpeed);
    this.airStart = -1;
    this.wasOnGround = true; // no landing effect when placed on the ground
    this.takeOffLock = 0;
    this.buffer = 0;
  }

  destroy(fromScene?: boolean): void {
    this.label?.destroy();
    super.destroy(fromScene);
  }
}
