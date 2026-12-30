import Phaser from 'phaser';
import { FX } from '../config/visuals';

/**
 * Small gradients drawn once by code, stretched and tinted by every effect (all
 * white: the tint gives the colour). They are the only textures the effects add.
 */
export const FXT = {
  /** Round light, falling off smoothly to nothing. */
  light: 'fx_light',
  /** Beam of a headlight, pointing right from the middle of its left side. */
  cone: 'fx_cone',
  /** Soft-edged ellipse: contact shadows. */
  shadow: 'fx_shadow',
  /** Transparent at the top, opaque at the bottom. */
  down: 'fx_down',
  /** Opaque at the left, transparent at the right. */
  side: 'fx_side',
  /** Filled box with soft edges. */
  box: 'fx_box',
  /** Bank of mist, tiles horizontally. */
  mist: 'fx_mist',
  /** Slanted ray of sunlight. */
  shaft: 'fx_shaft',
  /** Darkness of a pit: starts below the edge of the ground. */
  pit: 'fx_pit',
  /** Firefly: a few bright pixels in a small halo. */
  spark: 'fx_spark',
} as const;

type Alpha = (u: number, v: number) => number;

function bake(scene: Phaser.Scene, key: string, w: number, h: number, alpha: Alpha): void {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, w, h)!;
  const ctx = tex.getContext();
  const img = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
      img.data[i + 3] = Math.round(255 * Phaser.Math.Clamp(alpha((x + 0.5) / w, (y + 0.5) / h), 0, 1));
    }
  }
  ctx.putImageData(img, 0, 0);
  tex.refresh();
}

const smooth = (a: number, b: number, v: number): number => Phaser.Math.SmoothStep(v, a, b);

export function bakeFxTextures(scene: Phaser.Scene): void {
  bake(scene, FXT.light, 128, 128, (u, v) => {
    const r = Math.min(1, Math.hypot(u - 0.5, v - 0.5) * 2);
    return (1 - r * r) ** 2;
  });
  bake(scene, FXT.cone, 128, 64, (u, v) => {
    const spread = 0.05 + 0.42 * u;
    const d = Math.abs(v - 0.5) / spread;
    return d >= 1 ? 0 : (1 - d * d) ** 2 * (1 - u) ** 1.3 * smooth(0, 0.06, u);
  });
  bake(scene, FXT.shadow, 128, 32, (u, v) => 1 - smooth(0.25, 1, Math.hypot(u - 0.5, v - 0.5) * 2));
  // (odd sizes: a power of two would repeat, and bleed one edge into the opposite one)
  bake(scene, FXT.down, 3, 63, (_u, v) => v * v * (3 - 2 * v));
  bake(scene, FXT.side, 63, 3, (u) => (1 - u) ** 2);
  bake(scene, FXT.box, 64, 64, (u, v) => {
    const e = (t: number) => smooth(0, 0.22, t) * smooth(0, 0.22, 1 - t);
    return e(u) * e(v);
  });
  // a sum of waves with whole periods: it repeats without a seam
  bake(scene, FXT.mist, 512, 128, (u, v) => {
    const t = u * Math.PI * 2;
    const n = 0.5 + 0.2 * Math.sin(t * 2 + 1.3) + 0.16 * Math.sin(t * 3 + 4 + v * 3) + 0.12 * Math.sin(t * 5 + 2 - v * 5) + 0.07 * Math.sin(t * 9 + v * 7);
    return smooth(0, 0.5, v) * smooth(0, 0.42, 1 - v) * n;
  });
  bake(scene, FXT.pit, 3, 127, (_u, v) => smooth(0.13, 0.5, v));
  bake(scene, FXT.spark, 16, 16, (u, v) => {
    const r = Math.hypot(u - 0.5, v - 0.5) * 2;
    return Math.max(Math.abs(u - 0.5) < 0.13 && Math.abs(v - 0.5) < 0.13 ? 1 : 0, 0.42 * Math.max(0, 1 - r) ** 1.5);
  });
  bake(scene, FXT.shaft, 128, 256, (u, v) => {
    const c = 0.8 - 0.55 * v; // the sun is on the right
    const d = Math.abs(u - c) / (0.1 + 0.09 * v);
    return d >= 1 ? 0 : (1 - d * d) ** 1.5 * (1 - v) ** 0.8 * smooth(0, 0.08, v);
  });
}

/**
 * Dark shape of a sprite, for the plants close to the eye. (A tint is not enough:
 * the half-transparent pixels of the pictures would show as bright specks.)
 */
export function silhouette(scene: Phaser.Scene, key: string, color: string): string {
  const out = `${key}__dark`;
  if (scene.textures.exists(out) || !scene.textures.exists(key)) return out;
  const src = scene.textures.get(key).getSourceImage() as HTMLImageElement;
  const tex = scene.textures.createCanvas(out, src.width, src.height)!;
  const ctx = tex.getContext();
  ctx.drawImage(src, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, src.width, src.height);
  tex.refresh();
  return out;
}

/** Soft contact shadow, `w` x `h` px, centred on (x, y). */
export function softShadow(scene: Phaser.Scene, x: number, y: number, w: number, h: number, alpha: number): Phaser.GameObjects.Image {
  bakeFxTextures(scene);
  // (the ellipse fades out before its edge: drawn a little larger than asked)
  return scene.add.image(x, y, FXT.shadow).setDisplaySize(w * 1.25, h * 1.4).setTint(FX.shadow.color).setAlpha(alpha);
}
