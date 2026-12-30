import Phaser from 'phaser';
import { VISUALS } from '../config/visuals';
import { MoteField } from './Atmosphere';
import { bakeFxTextures, FXT } from './textures';
import type { View } from './view';

/** Start screen: fireflies and two slow rays of sunlight over the picture, behind the logo. */
export function dressTitle(scene: Phaser.Scene): void {
  bakeFxTextures(scene);
  const { width: w, height: h } = scene.scale;
  const rays = [0.42, 0.78].map((u, i) =>
    scene.add
      .image(w * u, -20, FXT.shaft)
      .setOrigin(0.5, 0)
      .setDisplaySize(w * 0.34, h * (1 + i * 0.12))
      .setTint(0xffe0b0)
      .setBlendMode(Phaser.BlendModes.ADD),
  );
  const motes = new MoteField(scene, VISUALS.forest1.motes, 0, 0);
  const view: View = { x: 0, y: 0, w, h, ox: 0, oy: 0 };
  let t = 0;
  const update = (_time: number, delta: number) => {
    const dt = Math.min(delta / 1000, 0.1);
    t += dt;
    view.x += 10 * dt; // drifts by itself
    rays.forEach((r, i) => r.setAlpha(0.13 + 0.05 * Math.sin(t * 0.5 + i * 2)));
    motes.update(view, t, dt);
  };
  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, update));
}
