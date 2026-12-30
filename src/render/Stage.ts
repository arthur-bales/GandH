import Phaser from 'phaser';
import type { Rgb, VisualPreset } from '../config/visuals';
import { StaticCuller } from '../utils/StaticCuller';
import { Breeze, Mist, MoteField, ParallaxRow } from './Atmosphere';
import { GradePipeline } from './GradePipeline';
import { Light, LightMap } from './LightMap';
import { Quality, hasWebGL } from './quality';
import { Shadows, type Support } from './Shadows';
import { bakeFxTextures } from './textures';
import { readView, type View } from './view';

export interface StageOptions {
  /** Above the level, below the texts and the speech bubbles. */
  lightDepth: number;
  shadowDepth: number;
  /** Ground height of the levels without platforms. */
  ground?: (x: number) => number;
  /** Things that move and can receive a shadow. */
  moving?: { supports: Support[]; depth: number };
  /** `floor`: world y below which nothing floats in front (it would look like stray pixels on the soil). */
  motes: { back: number; front: number; floor?: number };
  /** Usual height of the top of the view (world y): the planes of the scenery line up there. */
  restY?: number;
}

interface Flash {
  light: Light;
  left: number;
  duration: number;
  power: number;
}

/** Where a scene keeps its stage (scene data). */
const KEY = 'stage';

/**
 * All the visual effects of one level: light map, shadows, atmosphere and final pass,
 * updated together once per frame, after everything has moved. The setup of each
 * kind of level is in forest.ts, road.ts and livingRoom.ts.
 */
export class Stage {
  readonly view: View = { x: 0, y: 0, w: 1, h: 1, ox: 0, oy: 0 };
  /** Null without WebGL. */
  readonly map: LightMap | null;
  readonly shadows: Shadows;
  readonly mist: Mist;
  readonly breeze: Breeze;
  readonly motes: MoteField;
  /** Occlusion drawn once at load, hidden off screen. */
  readonly statics = new StaticCuller();
  readonly rows: ParallaxRow[] = [];
  /** Level-specific updates (lights following something, time of day…). */
  readonly onUpdate: ((t: number, dt: number) => void)[] = [];
  /** Where we are in the level, 0..1 (drives the ambient light). */
  progress: () => number = () => 0;
  /** Extra tint of the ambient light (anger of the boss…). */
  readonly mood = { r: 1, g: 1, b: 1 };
  private flashes: Flash[] = [];
  private grade?: GradePipeline;
  private time = 0;
  /** The light map has to be drawn again (not while the game is paused). */
  private stale = false;
  private readonly ambient: [number, number, number] = [1, 1, 1];

  constructor(readonly scene: Phaser.Scene, readonly preset: VisualPreset, o: StageOptions) {
    bakeFxTextures(scene);
    if (!hasWebGL(scene)) Quality.limit(0);
    this.map = hasWebGL(scene) ? new LightMap(scene, o.lightDepth) : null;
    this.shadows = new Shadows(scene, o.shadowDepth, this.map, o.ground, o.moving);
    this.mist = new Mist(scene, o.restY ?? 0);
    this.breeze = new Breeze(scene);
    this.motes = new MoteField(scene, preset.motes, o.motes.back, o.motes.front, o.motes.floor);
    for (let i = 0; i < 6 && this.map; i++) {
      this.flashes.push({ light: this.map.add({ x: 0, y: 0, radius: 100, color: 0xffffff, intensity: 1 }), left: 0, duration: 1, power: 0 });
      this.flashes[i].light.level = 0;
    }
    Quality.restart();
    this.applyQuality();

    const { POST_UPDATE, SHUTDOWN } = Phaser.Scenes.Events;
    const update = (_t: number, delta: number) => this.update(delta / 1000);
    const resize = () => this.map?.resize(scene);
    const { PRE_RENDER } = Phaser.Core.Events;
    const draw = (renderer: unknown) => {
      if (!renderer || !this.stale || !this.map) return;
      this.stale = false;
      this.map.draw(this.view, this.time);
    };
    scene.game.events.on(PRE_RENDER, draw);
    scene.events.on(POST_UPDATE, update);
    scene.scale.on(Phaser.Scale.Events.RESIZE, resize);
    scene.data.set(KEY, this);
    scene.events.once(SHUTDOWN, () => {
      scene.events.off(POST_UPDATE, update);
      scene.game.events.off(PRE_RENDER, draw);
      scene.scale.off(Phaser.Scale.Events.RESIZE, resize);
      this.grade?.detach();
      scene.data.remove(KEY);
    });
  }

  addRow(f: number, depth: number, stick: 'level' | 'top' | 'bottom', restY = 0): ParallaxRow {
    const row = new ParallaxRow(this.scene, f, depth, stick, restY);
    this.rows.push(row);
    return row;
  }

  /** Short burst of light (sparkles, impacts…). */
  flash(x: number, y: number, color: number, radius: number, power: number, ms: number): void {
    if (!this.map) return;
    const f = this.flashes.reduce((a, b) => (b.left < a.left ? b : a));
    f.left = f.duration = ms / 1000;
    f.power = power;
    Object.assign(f.light, { x, y, color, radius });
  }

  private applyQuality(): void {
    const t = Quality.tier;
    this.grade?.detach();
    this.grade = undefined;
    if (this.map && t === 2) this.grade = GradePipeline.attach(this.scene, this.map, this.preset.grade);
    this.map?.setVisible(t >= 1);
    this.mist.setVisible(t >= 1);
    this.motes.setVisible(t >= 1);
  }

  private updateAmbient(): void {
    const stops = this.preset.ambient;
    const p = Phaser.Math.Clamp(this.progress(), 0, 1);
    let a = stops[0];
    let b = a;
    for (const s of stops) {
      if (s.at <= p) a = s;
      b = s;
      if (s.at > p) break;
    }
    const k = b.at > a.at ? Phaser.Math.SmoothStep(p, a.at, b.at) : 0;
    const mix = (i: 0 | 1 | 2) => a.color[i] + (b.color[i] - a.color[i]) * k;
    this.ambient[0] = mix(0) * this.mood.r;
    this.ambient[1] = mix(1) * this.mood.g;
    this.ambient[2] = mix(2) * this.mood.b;
    this.map?.setAmbient(this.ambient as Rgb);
  }

  private update(dt: number): void {
    dt = Math.min(dt, 0.1);
    this.time += dt;
    if (Quality.tick()) this.applyQuality();
    const { view, time } = this;
    readView(this.scene.cameras.main, view);
    for (const f of this.onUpdate) f(time, dt);
    for (const r of this.rows) r.update(view);
    this.statics.update(this.scene.cameras.main);
    this.breeze.update(time);
    this.shadows.update(view);
    if (Quality.tier === 0) return;
    this.mist.update(view, dt);
    this.motes.update(view, time, dt);
    if (!this.map) return;
    for (const f of this.flashes) {
      f.left = Math.max(0, f.left - dt);
      f.light.level = f.power * (f.left / f.duration) ** 2;
    }
    this.updateAmbient();
    this.stale = true;
  }
}

/** Light burst in a level that has a stage (does nothing elsewhere). */
export function lightFlash(scene: Phaser.Scene, x: number, y: number, color = 0xffd27a, radius = 190, power = 0.8, ms = 450): void {
  (scene.data.get(KEY) as Stage | undefined)?.flash(x, y, color, radius, power, ms);
}
