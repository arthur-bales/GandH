import Phaser from 'phaser';

/** Part of the world shown by a camera, right now (Phaser's own `worldView` is one frame late). */
export interface View {
  x: number;
  y: number;
  w: number;
  h: number;
  /**
   * Where the view starts for an object with a scroll factor of 0: the camera zooms
   * those around the middle of the screen, `ox + (0..w)` spans the screen exactly.
   */
  ox: number;
  oy: number;
}

export function readView(cam: Phaser.Cameras.Scene2D.Camera, out: View): View {
  out.w = cam.width / cam.zoom;
  out.h = cam.height / cam.zoom;
  out.ox = (cam.width - out.w) / 2;
  out.oy = (cam.height - out.h) / 2;
  out.x = cam.scrollX + out.ox;
  out.y = cam.scrollY + out.oy;
  return out;
}

/** Positive remainder. */
export const wrap = (v: number, n: number): number => ((v % n) + n) % n;
