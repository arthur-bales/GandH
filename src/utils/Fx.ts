import Phaser from 'phaser';
import { lightFlash } from '../render/Stage';

const DUST = [0xd8c3a0, 0xb99b74, 0x9a7b57];
const LEAVES = [0x8fd16a, 0x5f9e3a, 0xc6e48b];
const SPARKS = [0xffd166, 0xffffff, 0xf4a259];

/**
 * Small pixel particles (dust, leaves, sparkles) of a scene. One emitter per kind,
 * kept for the whole scene: Phaser recycles its particles, so nothing is created
 * or destroyed while playing.
 */
export class Fx {
  private dustE: Phaser.GameObjects.Particles.ParticleEmitter;
  private leafE: Phaser.GameObjects.Particles.ParticleEmitter;
  private sparkE: Phaser.GameObjects.Particles.ParticleEmitter;
  /** Push given to the next dust particles (px/s, sideways). */
  private push = 0;

  constructor(private scene: Phaser.Scene, depth: number, dustTint: number[] = DUST) {
    const R = Phaser.Math.FloatBetween;
    this.dustE = scene.add
      .particles(0, 0, 'px', {
        speedX: { onEmit: () => this.push * R(0.4, 1) + R(-26, 26) },
        speedY: { min: -70, max: -12 },
        gravityY: 90,
        lifespan: { min: 260, max: 480 },
        scale: { start: 1.5, end: 0.5 },
        alpha: { start: 0.85, end: 0 },
        tint: dustTint,
        maxAliveParticles: 90,
        emitting: false,
      })
      .setDepth(depth);
    this.leafE = scene.add
      .particles(0, 0, 'px', {
        speedX: { min: -70, max: 70 },
        speedY: { min: -130, max: -40 },
        gravityY: 260,
        lifespan: { min: 450, max: 800 },
        scale: { start: 1.3, end: 0.8 },
        alpha: { start: 1, end: 0 },
        tint: LEAVES,
        maxAliveParticles: 60,
        emitting: false,
      })
      .setDepth(depth);
    this.sparkE = scene.add
      .particles(0, 0, 'spark', {
        speed: { min: 50, max: 170 },
        lifespan: { min: 350, max: 600 },
        scale: { start: 1, end: 0 },
        tint: SPARKS,
        maxAliveParticles: 80,
        emitting: false,
      })
      .setDepth(depth + 1);
  }

  /** Puff at the feet, thrown toward `push` (px/s, negative = left). */
  dust(x: number, y: number, count: number, push = 0): void {
    this.push = push;
    this.dustE.emitParticleAt(x, y - 3, count);
  }

  /** Landing: dust on both sides of the feet, `strength` 0..1. */
  land(x: number, y: number, halfWidth: number, strength: number): void {
    const n = 2 + Math.round(strength * 4);
    this.dust(x - halfWidth * 0.6, y, n, -60 - strength * 70);
    this.dust(x + halfWidth * 0.6, y, n, 60 + strength * 70);
  }

  leaves(x: number, y: number, count: number): void {
    this.leafE.emitParticleAt(x, y, count);
  }

  sparkle(x: number, y: number, count: number): void {
    this.sparkE.emitParticleAt(x, y, count);
    lightFlash(this.scene, x, y);
  }
}
