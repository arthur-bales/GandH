import Phaser from 'phaser';
import { DRIVING } from '../config/driving';
import { ROAD } from '../config/road';
import { Sfx } from '../audio/Sfx';
import type { DriveFrame } from './DrivingInput';
import { softShadow } from '../render/textures';
import { DRIVE_DEPTH } from './RoadManager';

/** What the van needs to know about the road under it. */
export interface Ground {
  groundY(x: number): number;
  slope(x: number): number;
}

const V = DRIVING.vehicle;
const T = DRIVING.trial;

/**
 * Arcade driving of a side-view vehicle sprite: progressive throttle, reactive
 * brake, coasting drag, slopes, take-off from bumps, landing. Visual feedback:
 * spinning wheels (cut from the van sprite itself), suspension bounce growing with
 * speed, pitch when accelerating / braking, exhaust, dust and skid marks.
 * Reusable by any driving level (no level logic here).
 */
export class VehicleController {
  readonly root: Phaser.GameObjects.Container;
  private chassis: Phaser.GameObjects.Container;
  private wheels: Phaser.GameObjects.Image[] = [];
  private shadow: Phaser.GameObjects.Image;
  /** Bottom-centre (wheel contact line). */
  x: number;
  y: number;
  speed = 0;
  vy = 0;
  grounded = true;
  airTime = 0;
  /** The player drives (false during the intro / the arrival). */
  controlsEnabled = false;
  /** Pushed back by something it could not knock over (px/s, negative = backwards). */
  private recoil = 0;
  /** Rotation speed in the air (rad/s, negative = nose going up). */
  private spin = 0;
  /** The brake was tilting the van in the air: it does not brake after landing until pressed again. */
  private brakeIsTilt = false;
  /** Lying on the road after an accident, until respawn(). */
  crashed = false;
  /** Landing after a real jump: `tilt` = angle between the van and the road (rad, absolute). */
  onLanding?: (tilt: number) => void;
  private pitch = 0;
  private suspension = 0;
  private suspensionV = 0;
  private time = 0;
  private fxTimer = 0;
  private skidTimer = 0;
  private autopilot?: { stopX: number; onStop: () => void };
  /** Last frame's intent (read by the HUD / engine sound). */
  throttle = false;
  braking = false;
  /** Collision box, kept up to date (also used by the biscuit pickup). */
  readonly body = { x: 0, y: 0, width: V.hitbox.width, height: V.hitbox.height };

  constructor(private scene: Phaser.Scene, x: number, private ground: Ground, private textureKey = 'trafic') {
    this.x = x;
    this.y = ground.groundY(x);
    const tex = scene.textures.get(textureKey).getSourceImage() as HTMLImageElement;
    const s = V.scale;
    this.shadow = softShadow(scene, x, this.y + 4, tex.width * s * 0.96, 26, 0.62).setDepth(DRIVE_DEPTH.vehicle - 1);
    const body = scene.add.image(0, 0, textureKey).setOrigin(0.5, 1).setScale(s);
    this.chassis = scene.add.container(0, 0, [body]);
    const W = ROAD.manifest.traficWheels;
    const parts: Phaser.GameObjects.GameObject[] = [this.chassis];
    for (const [name, c] of [['rear', W.rear], ['front', W.front]] as const) {
      const key = this.wheelTexture(name, c[0], c[1], W.r);
      const wheel = scene.add.image((c[0] - tex.width / 2) * s, (c[1] - tex.height) * s, key).setScale(s);
      this.wheels.push(wheel);
      parts.push(wheel);
    }
    this.root = scene.add.container(x, this.y, parts).setDepth(DRIVE_DEPTH.vehicle);
    this.syncBody();
  }

  /** A round copy of one wheel of the van sprite (so it can spin over the body). */
  private wheelTexture(name: string, cx: number, cy: number, r: number): string {
    const key = `${this.textureKey}_wheel_${name}`;
    if (this.scene.textures.exists(key)) return key;
    const src = this.scene.textures.get(this.textureKey).getSourceImage() as HTMLImageElement;
    const size = r * 2 + 2;
    const ct = this.scene.textures.createCanvas(key, size, size)!;
    const ctx = ct.getContext();
    ctx.save();
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(src, cx - size / 2, cy - size / 2, size, size, 0, 0, size, size);
    ctx.restore();
    ct.refresh();
    return key;
  }

  /** Front bumper x. */
  get front(): number {
    return this.x + this.body.width / 2;
  }

  get displayWidth(): number {
    return (this.scene.textures.get(this.textureKey).getSourceImage() as HTMLImageElement).width * V.scale;
  }

  /** The van hits something it cannot push: stops dead and bounces back a little. */
  bounceBack(): void {
    this.speed = 0;
    this.recoil = -260;
    this.suspensionV -= 140;
    this.scene.cameras.main.shake(140, 0.004);
  }

  /** Knocked something over: a jolt, most of the speed is kept. */
  impact(): void {
    this.speed *= DRIVING.hitSpeedKeep;
    this.suspensionV -= 220;
    this.pitch -= 0.05;
  }

  /** The van's angle (rad, negative = nose up). */
  get angle(): number {
    return this.root.rotation;
  }

  /** Perfect landing: a push forward (beyond the top speed, it then eases back). */
  boost(): void {
    this.speed = Math.min(V.maxSpeed * 1.1, this.speed + T.boost);
  }

  /** Accident: out of control, slides to a stop as it fell (or is thrown back by what it ran into). */
  crash(thrownBack: boolean): void {
    this.crashed = true;
    this.controlsEnabled = false;
    this.speed *= thrownBack ? 0 : 0.35;
    if (thrownBack) this.recoil = -520;
    this.vy = -420;
    this.y -= 2;
    this.grounded = false;
    this.airTime = 0;
    this.spin = this.angle < 0 ? -5 : 5;
  }

  /** Back on its wheels, stopped, at x. */
  respawn(x: number): void {
    this.crashed = false;
    this.controlsEnabled = true;
    this.x = x;
    this.y = this.ground.groundY(x);
    this.speed = this.vy = this.recoil = this.spin = this.airTime = 0;
    this.grounded = true;
    this.root.rotation = 0;
    this.syncBody();
  }

  /** Takes the wheel away from the player and stops smoothly at stopX. */
  driveTo(stopX: number, onStop: () => void): void {
    this.controlsEnabled = false;
    this.autopilot = { stopX, onStop };
  }

  update(input: DriveFrame, dt: number): void {
    this.time += dt;
    let throttle = this.controlsEnabled && input.throttle;
    let brake = this.controlsEnabled && input.brake && !throttle;
    if (!brake) this.brakeIsTilt = false;
    else if (!this.grounded) this.brakeIsTilt = true;
    else if (this.brakeIsTilt) brake = false;

    // --- longitudinal
    let accel: number;
    if (this.autopilot) {
      const dist = this.autopilot.stopX - this.x;
      const target = dist <= 0 ? 0 : Math.min(420, Math.sqrt(2 * 380 * dist) + 30);
      throttle = this.speed < target - 20;
      brake = this.speed > target + 20;
      accel = Phaser.Math.Clamp((target - this.speed) / Math.max(dt, 1e-3), -900, 700);
      if (dist <= 2 && this.speed < 60) {
        this.x = this.autopilot.stopX;
        this.speed = 0;
        accel = 0;
        const cb = this.autopilot.onStop;
        this.autopilot = undefined;
        cb();
      }
    } else if (this.crashed) {
      accel = this.grounded ? -900 : 0;
    } else if (!this.grounded) {
      accel = 0; // wheels off the road: the pedals tilt the van instead (updateTilt)
    } else if (throttle) {
      const t = Math.min(1, this.speed / V.maxSpeed);
      accel = V.acceleration * Phaser.Math.Linear(1, V.accelerationAtTop, t);
    } else if (brake) {
      accel = -V.brake;
    } else {
      accel = -V.drag;
    }
    this.throttle = throttle;
    this.braking = brake && this.grounded && this.speed > 40;
    if (this.grounded) accel += this.ground.slope(this.x) * V.slopeFactor;
    // the throttle tops out at maxSpeed; a descent / a jump may go a little beyond, then it eases back
    const cap = this.grounded && this.ground.slope(this.x) <= 0.05 ? V.maxSpeed : V.maxSpeed * 1.1;
    let next = this.speed + accel * dt;
    if (next > cap) next = Math.max(cap, this.speed - V.drag * 2 * dt);
    this.speed = Math.max(0, next);
    this.recoil = Phaser.Math.Linear(this.recoil, 0, Math.min(1, dt * 6));
    this.x += (this.speed + this.recoil) * dt;

    // --- vertical: follow the surface, take off when it drops away faster than gravity
    const gy = this.ground.groundY(this.x);
    if (this.grounded) {
      const g = V.gravity;
      const ballistic = this.y + this.vy * dt + 0.5 * g * dt * dt;
      // while the road still climbs just ahead the wheels stay on it: the take-off point is the
      // top of the ramp whatever the frame rate (not a tiny irregularity on the way up)
      const climbing = this.ground.slope(this.x + 40) < -0.1;
      if (!climbing && gy > ballistic + 0.75 && this.speed > 120) {
        this.grounded = false;
        this.airTime = 0;
        this.spin = throttle && this.controlsEnabled ? -T.takeOffSpin : 0;
        // leaving a ramp going up, fast: the bump acts as a kicker
        if (this.vy < -120 && this.speed >= V.kickSpeed) this.vy = Math.min(this.vy, -this.speed * V.kick);
        this.y = ballistic;
      } else {
        this.vy = (gy - this.y) / Math.max(dt, 1e-3);
        this.y = gy;
      }
    } else {
      this.airTime += dt;
      this.updateTilt(throttle, brake, dt);
      this.vy += V.airGravity * dt;
      this.y += this.vy * dt;
      if (this.y >= gy) {
        this.land(this.vy);
        this.y = gy;
        this.vy = this.ground.slope(this.x) * this.speed;
        this.grounded = true;
        if (this.controlsEnabled && this.airTime >= T.minAirTime) this.onLanding?.(Math.abs(this.angle - Math.atan(this.ground.slope(this.x))));
      }
    }

    this.animate(dt, throttle);
    this.syncBody();
  }

  /** In the air: throttle = nose up, brake = nose down, neither = levels itself (trials bike style). */
  private updateTilt(throttle: boolean, brake: boolean, dt: number): void {
    if (!this.crashed) {
      const torque = throttle ? -T.throttleTorque : brake ? T.brakeTorque : -T.levelPull * this.angle - T.levelDamping * this.spin;
      this.spin = Phaser.Math.Clamp(this.spin + torque * dt, -T.maxSpin, T.maxSpin);
    }
    this.root.rotation += this.spin * dt;
  }

  private land(impactVy: number): void {
    if (this.airTime < 0.12) return;
    const k = Phaser.Math.Clamp(impactVy / 900, 0.2, 1);
    this.suspensionV += 260 * k;
    this.scene.cameras.main.shake(110, 0.003 + 0.004 * k);
    Sfx.play(this.scene, 'land', { volume: 0.6 + 0.4 * k });
    for (const wx of [this.x - this.displayWidth * 0.32, this.x + this.displayWidth * 0.28]) {
      for (let i = 0; i < 4; i++) this.puff(wx + Phaser.Math.Between(-20, 20), this.y - 6, 0xc9b79a, -Phaser.Math.Between(20, 90), 0.5);
    }
  }

  private animate(dt: number, throttle: boolean): void {
    const t = this.speed / V.maxSpeed;
    // body angle follows the road (or the flight)
    const slopeAngle = Math.atan(this.ground.slope(this.x));
    // (in the air the player tilts the van: updateTilt; after an accident it stays as it fell)
    if (this.grounded && !this.crashed) this.root.rotation = Phaser.Math.Linear(this.root.rotation, slopeAngle, Math.min(1, dt * 14));
    // pitch: nose up when accelerating, dives when braking
    const pitchTarget = this.braking ? 0.045 : throttle && this.speed < V.maxSpeed * 0.9 ? -0.03 : 0;
    this.pitch = Phaser.Math.Linear(this.pitch, pitchTarget, Math.min(1, dt * 6));
    // suspension: damped spring + road rumble growing with speed
    this.suspensionV += (-this.suspension * 180 - this.suspensionV * 12) * dt;
    this.suspension += this.suspensionV * dt;
    const rumble = this.grounded ? Math.sin(this.time * (18 + 30 * t)) * 1.4 * t : 0;
    this.chassis.y = Phaser.Math.Clamp(this.suspension, -14, 14) * 0.25 + rumble;
    this.chassis.rotation = this.pitch;
    // wheels spin with the distance driven
    const r = ROAD.manifest.traficWheels.r * V.scale;
    for (const w of this.wheels) w.rotation += ((this.speed + this.recoil) * dt) / r;

    const gy = this.ground.groundY(this.x);
    // a tilted van is drawn higher, so that its lowest corner touches the road instead of sinking into it
    const sink = Math.abs(Math.sin(this.root.rotation - slopeAngle)) * this.displayWidth * 0.32;
    this.root.setPosition(this.x, Math.min(this.y, gy - sink));
    const lift = Phaser.Math.Clamp((gy - this.y) / 300, 0, 0.7);
    this.shadow.setPosition(this.x, gy + 4).setDisplaySize(this.displayWidth * 1.2 * (1 - lift), 36 * (1 - lift)).setAlpha(0.62 * (1 - lift));

    // --- particles
    this.fxTimer -= dt;
    if (this.fxTimer <= 0) {
      const rearX = this.x - this.displayWidth * 0.5;
      if (throttle) {
        this.fxTimer = 0.08;
        this.puff(rearX + 6, this.y - 22, 0x9a96a8, -Phaser.Math.Between(30, 70), 0.42);
      } else {
        this.fxTimer = 0.11;
      }
      if (this.grounded && this.speed > 260 && Math.random() < t) this.puff(this.x - this.displayWidth * 0.34, this.y - 4, 0xc9b79a, -Phaser.Math.Between(40, 110), 0.35);
    }
    this.skidTimer -= dt;
    if (this.braking && this.grounded && this.speed > 220) {
      if (this.skidTimer <= 0) {
        this.skidTimer = 0.03;
        for (const wx of [this.x - this.displayWidth * 0.32, this.x + this.displayWidth * 0.28]) {
          const m = this.scene.add.rectangle(wx, this.y - 2, 10, 5, 0x1b1b22, 0.5).setDepth(DRIVE_DEPTH.lines + 1);
          this.scene.tweens.add({ targets: m, alpha: 0, duration: 1600, delay: 400, onComplete: () => m.destroy() });
        }
      }
      Sfx.play(this.scene, 'skid', { volume: 0.5 });
    }
  }

  private puff(x: number, y: number, tint: number, vx: number, alpha: number): void {
    const p = this.scene.add.image(x, y, 'soft_glow').setTint(tint).setAlpha(alpha).setScale(0.16).setDepth(DRIVE_DEPTH.vehicle - 2);
    this.scene.tweens.add({ targets: p, x: x + vx, y: y - Phaser.Math.Between(14, 40), scale: 0.5, alpha: 0, duration: 650, ease: 'Quad.easeOut', onComplete: () => p.destroy() });
  }

  private syncBody(): void {
    this.body.x = this.x - this.body.width / 2;
    this.body.y = this.y - this.body.height;
  }
}
