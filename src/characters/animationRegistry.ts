import Phaser from 'phaser';
import type { CharacterId } from '../config/characters';
import { ANIMATION_SETTINGS, SPRITE_MANIFESTS, animKey, textureKey, type AnimName } from '../config/animations';

/**
 * Creates Phaser animations for every spritesheet of a character that actually
 * loaded. Returns the set of available animation names.
 */
export function registerCharacterAnimations(scene: Phaser.Scene, id: CharacterId): Set<AnimName> {
  const available = new Set<AnimName>();
  const manifest = SPRITE_MANIFESTS[id];
  const settings = ANIMATION_SETTINGS[id];

  for (const [name, sheet] of Object.entries(manifest.animations)) {
    const tex = textureKey(id, name);
    if (!scene.textures.exists(tex)) {
      console.warn(`[anim] ${id}/${name}: texture missing, animation skipped`);
      continue;
    }
    const realFrames = scene.textures.get(tex).frameTotal - 1; // minus __BASE
    if (realFrames !== sheet.frames) {
      console.warn(`[anim] ${id}/${name}: manifest says ${sheet.frames} frames, texture has ${realFrames}. Using ${realFrames}.`);
    }
    const s = settings[name as AnimName] ?? { fps: 10, loop: false };
    const order = (s.frames ?? [...Array(realFrames).keys()]).filter((f) => f < realFrames);
    const key = animKey(id, name);
    if (!scene.anims.exists(key)) {
      scene.anims.create({
        key,
        frames: scene.anims.generateFrameNumbers(tex, { frames: order }),
        frameRate: s.fps,
        repeat: s.loop ? -1 : 0,
      });
    }
    available.add(name as AnimName);
  }

  // Report the animations the game expects but that have no spritesheet yet.
  if (available.size === 0) {
    console.info(`[anim] ${id}: no spritesheet at all yet`);
    return available;
  }
  for (const name of Object.keys(settings) as AnimName[]) {
    if (!available.has(name)) {
      console.info(`[anim] ${id}/${name}: no spritesheet — a fallback will be used`);
    }
  }
  return available;
}
