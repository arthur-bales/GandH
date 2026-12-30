import Phaser from 'phaser';
import { FX, type Rgb } from '../config/visuals';
import { FXT } from './textures';
import type { View } from './view';

export interface LightOptions {
  x: number;
  y: number;
  /** Reach (px). */
  radius: number;
  color: number;
  /** 0..1: how much brighter the middle gets (1 = twice as bright as drawn). */
  intensity: number;
  /** Living flame: 0 = steady, 1 = nervous. */
  flicker?: number;
  /** Slow breathing: share of the intensity that comes and goes. */
  pulse?: number;
  /** Height / width of the lit area (1 = round). */
  squash?: number;
  /** Beam instead of a round light. */
  beam?: boolean;
}

/** One light. Its owner may move it, dim it (`level`) or change its colour at any time. */
export class Light {
  x: number;
  y: number;
  radius: number;
  color: number;
  intensity: number;
  readonly flicker: number;
  readonly pulse: number;
  readonly squash: number;
  readonly beam: boolean;
  rotation = 0;
  /** 0 = off, 1 = on. */
  level = 1;
  /** Intensity drawn in the last frame. */
  shown = 0;
  private readonly seed: number;

  constructor(o: LightOptions) {
    this.x = o.x;
    this.y = o.y;
    this.radius = o.radius;
    this.color = o.color;
    this.intensity = o.intensity;
    this.flicker = o.flicker ?? 0;
    this.pulse = o.pulse ?? 0;
    this.squash = o.squash ?? 1;
    this.beam = !!o.beam;
    this.seed = (o.x * 0.37) % 6.28;
  }

  update(t: number): void {
    let k = this.level * this.intensity;
    if (this.flicker) k *= 1 - this.flicker * (0.09 + 0.06 * Math.sin(t * 9.1 + this.seed) + 0.03 * Math.sin(t * 23.7 + this.seed * 3));
    if (this.pulse) k *= 1 - this.pulse * (0.5 + 0.5 * Math.sin(t * 1.9 + this.seed));
    this.shown = k;
  }
}

/** Area the daylight does not reach (burrow…). */
export interface Dark {
  x: number;
  y: number;
  w: number;
  h: number;
  alpha: number;
}

/**
 * The lighting of a scene. Ambient light, dark areas and lights are drawn into a small
 * texture, laid over the whole level with a "multiply by two" blend: mid grey leaves
 * the picture as drawn, darker dims it, brighter lights it up. One quad per light in
 * view and one for the screen, whatever the number of sprites; no sprite is modified.
 */
export class LightMap {
  static blend = -1;

  readonly lights: Light[] = [];
  readonly darks: Dark[] = [];
  readonly ambient = { r: 1, g: 1, b: 1 };
  readonly texture: Phaser.Textures.DynamicTexture;
  private readonly screen: Phaser.GameObjects.Image;
  private readonly fillStamp: Phaser.GameObjects.Image;
  private readonly darkStamp: Phaser.GameObjects.Image;
  private readonly lightStamp: Phaser.GameObjects.Image;
  private readonly beamStamp: Phaser.GameObjects.Image;

  constructor(scene: Phaser.Scene, depth: number) {
    const renderer = scene.sys.game.renderer as Phaser.Renderer.WebGL.WebGLRenderer;
    if (LightMap.blend < 0) LightMap.blend = renderer.addBlendMode([renderer.gl.DST_COLOR, renderer.gl.SRC_COLOR] as unknown as GLenum[], renderer.gl.FUNC_ADD);
    const key = `lightmap_${scene.sys.settings.key}`;
    if (scene.textures.exists(key)) scene.textures.remove(key);
    const { width, height } = LightMap.sizeFor(scene);
    this.texture = scene.textures.addDynamicTexture(key, width, height)!;
    this.screen = scene.add.image(0, 0, key).setOrigin(0, 0).setScrollFactor(0).setDepth(depth).setBlendMode(LightMap.blend);
    // stamps: never on the display list, moved from one light to the next
    const stamp = (tex: string) => new Phaser.GameObjects.Image(scene, 0, 0, tex);
    this.fillStamp = stamp('px').setOrigin(0, 0);
    this.darkStamp = stamp(FXT.box).setOrigin(0, 0).setTint(0x0a0612);
    this.lightStamp = stamp(FXT.light).setBlendMode(Phaser.BlendModes.ADD);
    this.beamStamp = stamp(FXT.cone).setOrigin(0, 0.5).setBlendMode(Phaser.BlendModes.ADD);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      for (const s of [this.fillStamp, this.darkStamp, this.lightStamp, this.beamStamp]) s.destroy();
      this.screen.destroy();
      scene.textures.remove(key);
    });
  }

  private static sizeFor(scene: Phaser.Scene): { width: number; height: number } {
    const even = (v: number) => Math.ceil((v * FX.lightMapScale) / 2) * 2;
    return { width: even(scene.scale.width), height: even(scene.scale.height) };
  }

  setVisible(on: boolean): void {
    this.screen.setVisible(on);
  }

  add(o: LightOptions): Light {
    const l = new Light(o);
    this.lights.push(l);
    return l;
  }

  setAmbient(c: Rgb): void {
    this.ambient.r = c[0];
    this.ambient.g = c[1];
    this.ambient.b = c[2];
  }

  /** The screen changed size. */
  resize(scene: Phaser.Scene): void {
    const { width, height } = LightMap.sizeFor(scene);
    this.texture.setSize(width, height);
    this.screen.setFrame('__BASE');
  }

  draw(view: View, time: number): void {
    const tex = this.texture;
    const kx = tex.width / view.w;
    const ky = tex.height / view.h;
    const a = this.ambient;
    const byte = (v: number) => Math.round(Phaser.Math.Clamp(v * 0.5, 0, 1) * 255);
    this.screen.setPosition(view.ox, view.oy).setDisplaySize(view.w, view.h);

    tex.clear(); // (the blend mode of the last light also applies when Phaser copies the drawing)
    tex.beginDraw();
    this.fillStamp.setDisplaySize(tex.width, tex.height).setTint((byte(a.r) << 16) | (byte(a.g) << 8) | byte(a.b));
    tex.batchDraw(this.fillStamp, 0, 0);
    for (const d of this.darks) {
      if (d.x > view.x + view.w || d.x + d.w < view.x || d.y > view.y + view.h || d.y + d.h < view.y) continue;
      this.darkStamp.setDisplaySize(d.w * kx, d.h * ky).setAlpha(d.alpha);
      tex.batchDraw(this.darkStamp, (d.x - view.x) * kx, (d.y - view.y) * ky);
    }
    for (const l of this.lights) {
      l.update(time);
      if (l.shown <= 0.004) continue;
      const r = l.radius;
      if (l.x - r > view.x + view.w || l.x + r < view.x || l.y - r > view.y + view.h || l.y + r < view.y) continue;
      const s = l.beam ? this.beamStamp : this.lightStamp;
      if (l.beam) s.setDisplaySize(r * kx, r * l.squash * ky).setRotation(l.rotation);
      else s.setDisplaySize(r * 2 * kx, r * 2 * l.squash * ky);
      s.setTint(l.color).setAlpha(Math.min(1, l.shown * 0.5));
      tex.batchDraw(s, (l.x - view.x) * kx, (l.y - view.y) * ky);
    }
    tex.endDraw();
  }

  /**
   * Where the strongest nearby light is, for the shadows: -1..1, negative when it is on
   * the left; close to 0 when far or right above.
   */
  sideOf(x: number, y: number): number {
    let best = 0;
    for (const l of this.lights) {
      if (l.beam || l.shown < 0.3 || l.radius < 120) continue;
      const dx = l.x - x;
      const d = Math.hypot(dx, l.y - y) / l.radius;
      if (d >= 1) continue;
      const k = l.shown * (1 - d) * Phaser.Math.Clamp(dx / 60, -1, 1);
      if (Math.abs(k) > Math.abs(best)) best = k;
    }
    return best;
  }
}
