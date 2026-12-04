import Phaser from 'phaser';
import { CAMERA } from '../config/gameConfig';

/**
 * Smooth, frame-rate independent follow camera with look-ahead and level bounds.
 * Switching target glides to the new character instead of snapping.
 * Extend `update` for future effects (zoom, shake presets, cinematic pans…).
 */
export class CameraController {
  private target?: { x: number; y: number; facing: number };
  private lookAhead = 0;
  private cam: Phaser.Cameras.Scene2D.Camera;

  constructor(scene: Phaser.Scene, private width: number, private height: number) {
    this.cam = scene.cameras.main;
    this.cam.setBounds(0, 0, width, height);
    this.cam.setRoundPixels(true);
  }

  follow(target: { x: number; y: number; facing: number }, snap = false): void {
    this.target = target;
    if (snap) {
      const d = this.desired();
      this.cam.setScroll(d.x, d.y);
    }
  }

  private desired(): { x: number; y: number } {
    const t = this.target!;
    return {
      x: Phaser.Math.Clamp(t.x + this.lookAhead - this.cam.width / 2, 0, Math.max(0, this.width - this.cam.width)),
      y: Phaser.Math.Clamp(t.y - 40 - this.cam.height * 0.6, 0, Math.max(0, this.height - this.cam.height)),
    };
  }

  update(dt: number): void {
    if (!this.target) return;
    this.lookAhead = Phaser.Math.Linear(this.lookAhead, this.target.facing * CAMERA.lookAhead, 1 - Math.exp(-2.5 * dt));
    const d = this.desired();
    const kx = 1 - Math.exp(-dt * 60 * CAMERA.lerpX);
    const ky = 1 - Math.exp(-dt * 60 * CAMERA.lerpY);
    // dead-zone on Y keeps the camera calm during small hops
    const dy = d.y - this.cam.scrollY;
    const yMove = Math.abs(dy) > CAMERA.deadzoneHeight / 2 ? dy - Math.sign(dy) * (CAMERA.deadzoneHeight / 2) : 0;
    this.cam.setScroll(this.cam.scrollX + (d.x - this.cam.scrollX) * kx, this.cam.scrollY + yMove * ky);
  }
}
