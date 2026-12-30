import Phaser from 'phaser';

const leaving = new Set<Phaser.Scene>();

/** A HUD is fading out: its menus and shortcuts no longer react. */
export function isLeaving(hud: Phaser.Scene): boolean {
  return leaving.has(hud);
}

/**
 * Fades the screen to the colour every scene fades in from, then runs `go`
 * (restart, next level, main menu). The HUD is drawn above its level, so its
 * camera covers both. A second call during the fade is ignored.
 */
export function leave(hud: Phaser.Scene, go: () => void): void {
  if (leaving.has(hud)) return;
  leaving.add(hud);
  // (also when the HUD is rebuilt during the fade, by a rotation: the menu comes back)
  hud.events.once(Phaser.Scenes.Events.SHUTDOWN, () => leaving.delete(hud));
  const cam = hud.cameras.main;
  cam.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
    leaving.delete(hud);
    go();
  });
  // forced: a plain fadeOut is ignored while the opening fade-in is still running
  cam.fade(160, 43, 35, 64, true);
}
