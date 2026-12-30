import Phaser from 'phaser';

interface Freeze {
  left: number;
  end: () => void;
}

const frozen = new Map<Phaser.Scene, Freeze>();

/** Is the scene held still by an impact? (its update then advances by 0 s) */
export function isFrozen(scene: Phaser.Scene): boolean {
  return frozen.has(scene);
}

/**
 * Hit stop: the action holds its breath for a few frames on an impact, which gives
 * it weight. Physics, tweens, timers and animations stop together, then go on
 * exactly where they were. A longer stop replaces a shorter one, they never add up.
 */
export function hitStop(scene: Phaser.Scene, ms: number): void {
  const running = frozen.get(scene);
  if (running) {
    running.left = Math.max(running.left, ms);
    return;
  }
  const world = scene.physics.world;
  const { PRE_UPDATE, SHUTDOWN } = Phaser.Scenes.Events;
  world.pause();
  scene.tweens.timeScale = 0;
  scene.time.timeScale = 0;
  scene.anims.globalTimeScale = 0;
  const tick = (_t: number, delta: number) => {
    f.left -= delta;
    if (f.left <= 0) f.end();
  };
  const f: Freeze = {
    left: ms,
    end: () => {
      frozen.delete(scene);
      scene.events.off(PRE_UPDATE, tick);
      scene.events.off(SHUTDOWN, f.end);
      world.resume();
      scene.tweens.timeScale = 1;
      scene.time.timeScale = 1;
      scene.anims.globalTimeScale = 1;
    },
  };
  frozen.set(scene, f);
  scene.events.on(PRE_UPDATE, tick);
  scene.events.once(SHUTDOWN, f.end);
}
