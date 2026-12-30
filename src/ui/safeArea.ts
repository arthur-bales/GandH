import Phaser from 'phaser';

export interface SideInsets {
  left: number;
  right: number;
}

/** Reads the CSS safe area (notch, Dynamic Island, rounded corners) in CSS pixels. */
function cssInsets(): SideInsets {
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;visibility:hidden;padding-left:env(safe-area-inset-left,0px);padding-right:env(safe-area-inset-right,0px)';
  document.body.appendChild(probe);
  const s = getComputedStyle(probe);
  const out = { left: parseFloat(s.paddingLeft) || 0, right: parseFloat(s.paddingRight) || 0 };
  probe.remove();
  return out;
}

/**
 * Width to keep free on each side of the game, in game pixels: the picture runs
 * under the notch, the HUD and the buttons do not. 0 on screens without a notch.
 */
export function safeSides(scene: Phaser.Scene): SideInsets {
  const { width: W, height: H } = scene.scale;
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H); // same as Phaser's FIT mode
  if (!(scale > 0)) return { left: 0, right: 0 };
  const margin = (window.innerWidth - W * scale) / 2; // empty band beside the canvas, if any
  const css = cssInsets();
  const toGame = (px: number) => Math.round(Math.max(0, px - margin) / scale);
  return { left: toGame(css.left), right: toGame(css.right) };
}
