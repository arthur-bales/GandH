import Phaser from 'phaser';
import '@fontsource/pixelify-sans/latin-400.css';
import '@fontsource/pixelify-sans/latin-700.css';
import { GAME_HEIGHT, GAME_WIDTH_MAX, GAME_WIDTH_MIN } from './config/gameConfig';
import { BootScene } from './scenes/BootScene';
import { TitleScene } from './scenes/TitleScene';
import { GameScene } from './scenes/GameScene';
import { UIScene } from './scenes/UIScene';
import { AnimViewerScene } from './scenes/AnimViewerScene';
import { DriveScene } from './scenes/DriveScene';
import { DrivingHUD } from './scenes/DrivingHUD';
import { BossScene } from './scenes/BossScene';
import { BossHUD } from './scenes/BossHUD';

/** Logical width that matches the window ratio, so the canvas fills the screen. */
function widthForWindow(): number {
  const ratio = window.innerWidth / Math.max(1, window.innerHeight);
  const w = Math.round(GAME_HEIGHT * ratio);
  return Math.min(GAME_WIDTH_MAX, Math.max(GAME_WIDTH_MIN, w)) & ~1;
}

// iPhone browsers refuse full screen to web pages: only the home screen icon hides their bars.
// The « turn your phone » screen explains it, unless the game already runs from that icon.
if (/iPhone|iPod/.test(navigator.userAgent) && !(navigator as { standalone?: boolean }).standalone) {
  document.documentElement.classList.add('iphone-browser');
}

/** Phaser draws text on canvases: the web font must be ready before the first text is created. */
async function loadFonts(): Promise<void> {
  try {
    await Promise.race([
      Promise.all([document.fonts.load('16px "Pixelify Sans"'), document.fonts.load('bold 16px "Pixelify Sans"')]),
      new Promise((r) => setTimeout(r, 3000)), // never block the game on a slow network
    ]);
  } catch {
    /* fall back to the default font */
  }
}

void loadFonts().then(() => {

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    backgroundColor: '#2b2340',
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      width: widthForWindow(),
      height: GAME_HEIGHT,
    },
    render: { antialias: true, pixelArt: false, roundPixels: true },
    physics: {
      default: 'arcade',
      arcade: { gravity: { x: 0, y: 0 }, debug: false, fps: 120, tileBias: 32 },
    },
    input: { activePointers: 5 },
    fps: { target: 60 },
    scene: [BootScene, TitleScene, GameScene, UIScene, AnimViewerScene, DriveScene, DrivingHUD, BossScene, BossHUD],
  });

  // handy for tests / debugging from the browser console
  (window as unknown as { __game?: unknown }).__game = game;

  // Phaser hands each key event to the scenes at once, but only empties its queue at the end
  // of the frame: during a slow frame, fast presses were replayed several times (the pause
  // menu opened and closed by itself). Registered after Phaser's own listeners.
  game.events.once(Phaser.Core.Events.READY, () => {
    const keyboard = game.input.keyboard as unknown as { queue: KeyboardEvent[] } | null;
    if (!keyboard) return;
    const handled = () => (keyboard.queue = []);
    window.addEventListener('keydown', handled);
    window.addEventListener('keyup', handled);
  });

  // Orientation change / window resize: adapt the logical width (scenes listen to the scale 'resize' event).
  let resizeTimer: number | undefined;
  window.addEventListener('resize', () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      const w = widthForWindow();
      if (Math.abs(w - game.scale.gameSize.width) >= 4) game.scale.setGameSize(w, GAME_HEIGHT);
      game.scale.refresh();
    }, 150);
  });
});
