import Phaser from 'phaser';

/** Colours used to tell what an element does at a glance. */
export const HIGHLIGHT = {
  collectible: 0xffe066, // biscuits
  action: 0xffb347, // things to dig / use
  magic: 0x6fe7ff, // rune stone, things reacting to a bark
  bounce: 0xff8fe0, // springy mushrooms
  checkpoint: 0xffe08a,
  danger: 0xff3b3b, // carnivorous plants
  platform: 0xfff5d6, // moving logs
  info: 0xffffff, // signs
};

/** `?nofx` in the URL disables the glow (performance comparison). */
const NO_FX = new URLSearchParams(window.location.search).has('nofx');

type Target = Phaser.GameObjects.Image | Phaser.GameObjects.Sprite;

interface Entry {
  obj: Target;
  glow: Phaser.GameObjects.Image;
  pad: number;
  pulse: { v: number };
}

/** Glowing objects of each scene, kept in sync with their target every frame. */
const registry = new Map<Phaser.Scene, Entry[]>();

function entries(scene: Phaser.Scene): Entry[] {
  let list = registry.get(scene);
  if (!list) {
    list = [];
    registry.set(scene, list);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => registry.delete(scene));
  }
  return list;
}

/**
 * Builds (once per texture + colour) a soft coloured halo around the
 * texture's silhouette. Drawn behind the object, only the rim shows, which
 * reads as a glowing outline. Pre-rendered on a canvas: no per-frame shader
 * cost (the WebGL glow FX halved the frame rate on modest devices).
 */
function glowTexture(scene: Phaser.Scene, key: string, color: number, pad: number): string {
  const gkey = `${key}__glow_${color.toString(16)}`;
  if (scene.textures.exists(gkey)) return gkey;
  const src = scene.textures.get(key).getSourceImage() as HTMLImageElement | HTMLCanvasElement;
  const w = src.width;
  const h = src.height;
  // 1. coloured silhouette
  const sil = document.createElement('canvas');
  sil.width = w + pad * 2;
  sil.height = h + pad * 2;
  const sc = sil.getContext('2d')!;
  sc.drawImage(src, pad, pad);
  sc.globalCompositeOperation = 'source-in';
  sc.fillStyle = `#${color.toString(16).padStart(6, '0')}`;
  sc.fillRect(0, 0, sil.width, sil.height);
  // 2. dilated + blurred copy of it (shadowBlur works on every browser, unlike ctx.filter)
  const tex = scene.textures.createCanvas(gkey, sil.width, sil.height)!;
  const ctx = tex.getContext();
  const r = Math.max(2, Math.round(pad * 0.35));
  ctx.shadowColor = sc.fillStyle as string;
  ctx.shadowBlur = pad * 0.8;
  for (let a = 0; a < 16; a++) {
    const t = (a / 16) * Math.PI * 2;
    ctx.drawImage(sil, Math.cos(t) * r, Math.sin(t) * r);
  }
  tex.refresh();
  return gkey;
}

/**
 * Glowing, slowly pulsing outline around an interactive object, so it stands
 * out from the decor. `strength` ~ halo thickness in source-texture pixels / 3.
 */
export function highlight(scene: Phaser.Scene, obj: Target, color: number, strength = 4, pulse = true): void {
  if (NO_FX) return;
  // the halo is defined in texture pixels: keep it visually similar whatever the display scale
  const pad = Math.round(Math.max(6, (strength * 3) / Math.max(0.2, Math.abs(obj.scaleX))));
  const key = glowTexture(scene, obj.texture.key, color, pad);
  const glow = scene.add.image(obj.x, obj.y, key).setDepth(obj.depth - 0.001);
  const e: Entry = { obj, glow, pad, pulse: { v: 1 } };
  if (pulse) {
    scene.tweens.add({ targets: e.pulse, v: { from: 0.45, to: 1 }, duration: 900 + Math.random() * 300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }
  entries(scene).push(e);
  sync(e);
}

function sync(e: Entry): void {
  const { obj, glow, pad } = e;
  const fw = obj.frame.realWidth;
  const fh = obj.frame.realHeight;
  glow
    .setPosition(obj.x, obj.y)
    .setOrigin((obj.originX * fw + pad) / (fw + pad * 2), (obj.originY * fh + pad) / (fh + pad * 2))
    .setScale(obj.scaleX, obj.scaleY)
    .setAngle(obj.angle)
    .setFlip(obj.flipX, obj.flipY)
    .setVisible(obj.visible)
    .setAlpha(obj.alpha * e.pulse.v * 0.95);
}

/** Call once per frame (follows moving / bobbing / squashed objects). */
export function updateHighlights(scene: Phaser.Scene): void {
  const list = registry.get(scene);
  if (!list) return;
  for (let i = list.length - 1; i >= 0; i--) {
    const e = list[i];
    if (!e.obj.scene) {
      e.glow.destroy(); // target destroyed (collected biscuit…)
      list.splice(i, 1);
      continue;
    }
    sync(e);
  }
}

/** Removes the glow (e.g. once a dig spot is used). */
export function unhighlight(obj: Target): void {
  const list = registry.get(obj.scene);
  const i = list?.findIndex((e) => e.obj === obj) ?? -1;
  if (!list || i < 0) return;
  list[i].glow.destroy();
  list.splice(i, 1);
}
