import Phaser from 'phaser';

/** Row of pixel hearts (full = red, lost = dark), `step` px apart, first heart centred at x0. */
export function drawHearts(g: Phaser.GameObjects.Graphics, x0: number, y: number, hp: number, max: number, step = 24, r = 8): void {
  g.clear();
  for (let i = 0; i < max; i++) {
    const x = x0 + i * step;
    const full = i < hp;
    g.fillStyle(full ? 0xe63946 : 0x1a1428, full ? 1 : 0.55);
    g.fillCircle(x - r / 2, y - 2, r / 2 + 1).fillCircle(x + r / 2, y - 2, r / 2 + 1);
    g.fillTriangle(x - r - 0.5, y - 0.5, x + r + 0.5, y - 0.5, x, y + r + 1);
    if (full) g.fillStyle(0xff8a95, 0.9).fillCircle(x - r / 2 - 1, y - 4, r * 0.22);
  }
}
