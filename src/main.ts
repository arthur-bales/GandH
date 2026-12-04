import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH_MAX, GAME_WIDTH_MIN } from './config/gameConfig';
import { BootScene } from './scenes/BootScene';
import { TitleScene } from './scenes/TitleScene';
import { GameScene } from './scenes/GameScene';
import { UIScene } from './scenes/UIScene';
import { AnimViewerScene } from './scenes/AnimViewerScene';

/** Logical width that matches the window ratio, so the canvas fills the screen. */
function widthForWindow(): number {
  const ratio = window.innerWidth / Math.max(1, window.innerHeight);
  const w = Math.round(GAME_HEIGHT * ratio);
  return Math.min(GAME_WIDTH_MAX, Math.max(GAME_WIDTH_MIN, w)) & ~1;
}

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
  scene: [BootScene, TitleScene, GameScene, UIScene, AnimViewerScene],
});

// handy for tests / debugging from the browser console
(window as unknown as { __game?: unknown }).__game = game;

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
