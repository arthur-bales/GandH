import Phaser from 'phaser';
import type { LevelTheme } from '../levels/types';

/**
 * Temporary, code-generated textures for objects and scenery (NOT characters).
 * Each key can later be replaced by a real file declared in config/assets.ts:
 * generation is skipped when a texture with that key already exists.
 */
function make(scene: Phaser.Scene, key: string, w: number, h: number, draw: (g: Phaser.GameObjects.Graphics) => void): void {
  if (scene.textures.exists(key)) return;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  draw(g);
  g.generateTexture(key, w, h);
  g.destroy();
}

/** Canvas textures with smooth gradients (graphics can't draw those). */
function makeGradients(scene: Phaser.Scene): void {
  if (!scene.textures.exists('soft_glow')) {
    const t = scene.textures.createCanvas('soft_glow', 128, 128)!;
    const ctx = t.getContext();
    const grd = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.35, 'rgba(255,255,255,0.45)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, 128, 128);
    t.refresh();
  }
  if (!scene.textures.exists('pit_shade')) {
    const t = scene.textures.createCanvas('pit_shade', 16, 256)!;
    const ctx = t.getContext();
    const grd = ctx.createLinearGradient(0, 0, 0, 256);
    grd.addColorStop(0, 'rgba(20,14,26,0)');
    grd.addColorStop(0.2, 'rgba(20,14,26,0.7)');
    grd.addColorStop(0.5, 'rgba(12,8,16,1)');
    grd.addColorStop(1, 'rgba(12,8,16,1)');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, 16, 256);
    t.refresh();
  }
}

export function generateCommonTextures(scene: Phaser.Scene): void {
  makeGradients(scene);
  // Biscuit: round cookie with chocolate chips
  make(scene, 'biscuit', 40, 40, (g) => {
    g.fillStyle(0x7a4a1f, 1).fillCircle(20, 21, 18);
    g.fillStyle(0xe8a95a, 1).fillCircle(20, 19, 17);
    g.fillStyle(0xf6c98a, 1).fillCircle(16, 14, 7);
    g.fillStyle(0x5a3416, 1);
    [[12, 20], [24, 12], [26, 25], [17, 28], [29, 18]].forEach(([x, y]) => g.fillCircle(x, y, 2.6));
  });
  make(scene, 'spark', 16, 16, (g) => {
    g.fillStyle(0xffffff, 1).fillCircle(8, 8, 3);
    g.fillStyle(0xfff3b0, 0.8).fillTriangle(8, 0, 10, 8, 6, 8).fillTriangle(8, 16, 10, 8, 6, 8);
    g.fillTriangle(0, 8, 8, 6, 8, 10).fillTriangle(16, 8, 8, 6, 8, 10);
  });
  // square pixel of the dust / leaves particles
  make(scene, 'px', 4, 4, (g) => g.fillStyle(0xffffff, 1).fillRect(0, 0, 4, 4));
  make(scene, 'dot', 8, 8, (g) => g.fillStyle(0xffffff, 1).fillCircle(4, 4, 4));
  make(scene, 'ring', 128, 128, (g) => g.lineStyle(6, 0xffffff, 1).strokeCircle(64, 64, 60));
  make(scene, 'arrow', 24, 18, (g) => {
    g.fillStyle(0xffffff, 1).fillTriangle(0, 0, 24, 0, 12, 16);
    g.lineStyle(2, 0x2b2340, 1).strokeTriangle(1, 1, 23, 1, 12, 15);
  });
  // Crate
  make(scene, 'crate', 80, 80, (g) => {
    g.fillStyle(0x6b3f1d, 1).fillRoundedRect(0, 0, 80, 80, 8);
    g.fillStyle(0xc98a4b, 1).fillRoundedRect(5, 5, 70, 70, 6);
    g.fillStyle(0xa86c34, 1).fillRect(5, 34, 70, 12);
    g.lineStyle(7, 0x8a5426, 1).lineBetween(12, 12, 68, 68).lineBetween(68, 12, 12, 68);
    g.fillStyle(0x6b3f1d, 1);
    [[10, 10], [70, 10], [10, 70], [70, 70]].forEach(([x, y]) => g.fillCircle(x, y, 3));
  });
  // Lever
  make(scene, 'lever_base', 56, 24, (g) => {
    g.fillStyle(0x4a4e69, 1).fillRoundedRect(0, 6, 56, 18, 6);
    g.fillStyle(0x6c7193, 1).fillRoundedRect(4, 8, 48, 8, 4);
  });
  make(scene, 'lever_handle', 14, 60, (g) => {
    g.fillStyle(0x8d8d8d, 1).fillRect(5, 10, 4, 50);
    g.fillStyle(0xe63946, 1).fillCircle(7, 8, 7);
    g.fillStyle(0xff8a8a, 1).fillCircle(5, 6, 2.5);
  });
  // Forest lever: wooden handle with a leather grip on a mossy stone base
  make(scene, 'lever_forest_base', 64, 30, (g) => {
    g.fillStyle(0x3d3a4a, 1).fillRoundedRect(0, 8, 64, 22, 6);
    g.fillStyle(0x6f6b7d, 1).fillRoundedRect(3, 10, 58, 16, 5);
    g.fillStyle(0x8f8aa0, 1).fillRect(8, 12, 48, 4);
    g.fillStyle(0x5f9e3a, 1).fillEllipse(14, 10, 22, 8).fillEllipse(44, 9, 26, 7);
    g.fillStyle(0x8fd16a, 1).fillEllipse(12, 8, 10, 3).fillEllipse(46, 7, 12, 3);
  });
  make(scene, 'lever_forest_handle', 18, 66, (g) => {
    g.fillStyle(0x3b2412, 1).fillRect(5, 12, 8, 54);
    g.fillStyle(0x8b5e34, 1).fillRect(6, 12, 5, 54);
    g.fillStyle(0xb07a4a, 1).fillRect(7, 14, 2, 50);
    g.fillStyle(0x3b2412, 1).fillRoundedRect(0, 0, 18, 18, 5);
    g.fillStyle(0xc0392b, 1).fillRoundedRect(2, 2, 14, 14, 4);
    g.fillStyle(0xff8a65, 1).fillRect(4, 4, 5, 3);
  });
  // Pressure plate: mossy stone slab with a carved rune
  make(scene, 'pressure_plate', 96, 26, (g) => {
    g.fillStyle(0x2b2838, 1).fillRect(0, 8, 96, 18);
    g.fillStyle(0x6f6b7d, 1).fillRect(3, 10, 90, 13);
    g.fillStyle(0x9a95ab, 1).fillRect(3, 10, 90, 4);
    g.fillStyle(0x3d3a4a, 1).fillRect(40, 15, 16, 3).fillRect(46, 12, 4, 9);
    g.fillStyle(0x5f9e3a, 1).fillEllipse(10, 9, 22, 7).fillEllipse(84, 9, 20, 6);
    g.fillStyle(0x8fd16a, 1).fillEllipse(9, 7, 10, 3).fillEllipse(86, 7, 8, 2);
  });
  // Gate (tiled vertically)
  make(scene, 'gate', 36, 64, (g) => {
    g.fillStyle(0x5c3b1e, 1).fillRect(0, 0, 36, 64);
    g.fillStyle(0x8b5a2b, 1).fillRect(3, 0, 13, 64).fillRect(20, 0, 13, 64);
    g.fillStyle(0x3c3c3c, 1).fillRect(0, 28, 36, 8);
    g.fillStyle(0x9a9a9a, 1).fillCircle(9, 32, 2).fillCircle(27, 32, 2);
  });
  make(scene, 'stone_door', 64, 64, (g) => {
    g.fillStyle(0x6d6875, 1).fillRect(0, 0, 64, 64);
    g.fillStyle(0x8e8a96, 1).fillRect(2, 2, 28, 28).fillRect(34, 2, 28, 28).fillRect(2, 34, 60, 28);
    g.fillStyle(0xa9a5b2, 1).fillRect(4, 4, 24, 4).fillRect(36, 4, 24, 4).fillRect(4, 36, 56, 4);
  });
  // Moving platform
  make(scene, 'moving_platform', 64, 28, (g) => {
    g.fillStyle(0x3d5a80, 1).fillRoundedRect(0, 0, 64, 28, 8);
    g.fillStyle(0x98c1d9, 1).fillRoundedRect(3, 3, 58, 10, 5);
    g.fillStyle(0xe0fbfc, 1).fillCircle(14, 20, 3).fillCircle(50, 20, 3);
  });
  // Dig spot (dirt mound)
  make(scene, 'dig_spot', 96, 40, (g) => {
    g.fillStyle(0x6b4423, 1).fillEllipse(48, 30, 96, 40);
    g.fillStyle(0x8b5e34, 1).fillEllipse(48, 26, 80, 28);
    g.fillStyle(0xa47148, 1);
    [[30, 20], [55, 16], [68, 24], [40, 28]].forEach(([x, y]) => g.fillCircle(x, y, 4));
    g.fillStyle(0xfff3b0, 1).fillCircle(48, 12, 2);
  });
  make(scene, 'dug_hole', 96, 20, (g) => {
    g.fillStyle(0x3b2412, 1).fillEllipse(48, 10, 80, 16);
    g.fillStyle(0x8b5e34, 1).fillEllipse(10, 12, 20, 10).fillEllipse(86, 12, 20, 10);
  });
  // Bell (bark target)
  make(scene, 'bell', 64, 120, (g) => {
    g.fillStyle(0x6b4423, 1).fillRect(28, 20, 8, 100);
    g.fillRect(6, 14, 52, 10);
    g.fillStyle(0xf4c430, 1).fillTriangle(32, 26, 14, 72, 50, 72);
    g.fillCircle(32, 36, 12);
    g.fillStyle(0xd4a017, 1).fillRect(12, 68, 40, 8);
    g.fillStyle(0xfff3b0, 1).fillCircle(26, 38, 3);
    g.fillStyle(0x6b4423, 1).fillCircle(32, 80, 5);
  });
  // Thorns hazard
  make(scene, 'thorns', 48, 34, (g) => {
    g.fillStyle(0x2d6a4f, 1).fillEllipse(24, 26, 48, 20);
    g.fillStyle(0x40916c, 1).fillEllipse(24, 22, 40, 16);
    g.fillStyle(0xf1faee, 1);
    for (let i = 0; i < 5; i++) g.fillTriangle(4 + i * 10, 20, 8 + i * 10, 0, 12 + i * 10, 20);
    g.fillStyle(0xd62828, 1).fillCircle(14, 22, 3).fillCircle(34, 24, 3);
  });
  // Checkpoint
  make(scene, 'checkpoint_off', 40, 80, (g) => {
    g.fillStyle(0x6c757d, 1).fillRect(4, 0, 5, 80);
    g.fillStyle(0xadb5bd, 1).fillTriangle(9, 4, 38, 16, 9, 28);
  });
  make(scene, 'checkpoint_on', 40, 80, (g) => {
    g.fillStyle(0x6c757d, 1).fillRect(4, 0, 5, 80);
    g.fillStyle(0x52b788, 1).fillTriangle(9, 4, 38, 16, 9, 28);
  });
  // Goal
  make(scene, 'goal_flag', 80, 220, (g) => {
    g.fillStyle(0x495057, 1).fillRect(10, 0, 8, 220);
    g.fillStyle(0xffd166, 1).fillCircle(14, 6, 8);
    g.fillStyle(0xef476f, 1).fillTriangle(18, 14, 78, 40, 18, 66);
    g.fillStyle(0xffffff, 1).fillCircle(38, 40, 8);
  });
  // Sign
  make(scene, 'sign', 64, 70, (g) => {
    g.fillStyle(0x6b4423, 1).fillRect(28, 30, 8, 40);
    g.fillStyle(0x9c6644, 1).fillRoundedRect(0, 0, 64, 36, 6);
    g.fillStyle(0xddb892, 1).fillRoundedRect(4, 4, 56, 28, 4);
    g.fillStyle(0x7f5539, 1).fillRect(12, 12, 40, 3).fillRect(12, 20, 30, 3);
  });
}

export function generateThemeTextures(scene: Phaser.Scene, t: LevelTheme): void {
  const k = t.tileset;
  make(scene, `${k}_fill`, 64, 64, (g) => {
    g.fillStyle(t.groundFill, 1).fillRect(0, 0, 64, 64);
    g.fillStyle(t.groundFillDark, 1);
    [[8, 10, 6], [40, 6, 4], [24, 34, 5], [52, 44, 6], [10, 52, 4], [44, 24, 3]].forEach(([x, y, r]) => g.fillCircle(x, y, r));
  });
  make(scene, `${k}_top`, 64, 24, (g) => {
    g.fillStyle(t.groundTop, 1).fillRect(0, 0, 64, 18);
    for (let i = 0; i < 8; i++) g.fillCircle(4 + i * 8, 18, 5);
    g.fillStyle(t.groundTopLight, 1).fillRect(0, 0, 64, 5);
    g.fillStyle(t.groundTopLight, 1).fillCircle(14, 8, 2).fillCircle(44, 10, 2);
  });
  make(scene, `${k}_rock`, 64, 64, (g) => {
    g.fillStyle(t.rock, 1).fillRect(0, 0, 64, 64);
    g.fillStyle(Phaser.Display.Color.IntegerToColor(t.rock).darken(15).color, 1);
    g.fillRect(0, 30, 64, 4).fillRect(30, 0, 4, 30).fillRect(10, 34, 4, 30).fillRect(48, 34, 4, 30);
  });
  make(scene, `${k}_hills_far`, 512, 200, (g) => {
    g.fillStyle(t.hillsFar, 1);
    g.fillEllipse(80, 200, 300, 260).fillEllipse(300, 210, 380, 220).fillEllipse(500, 200, 260, 240);
    g.fillEllipse(-10, 200, 200, 180);
  });
  make(scene, `${k}_hills_near`, 512, 160, (g) => {
    g.fillStyle(t.hillsNear, 1);
    g.fillEllipse(120, 170, 340, 180).fillEllipse(400, 175, 300, 150).fillEllipse(-60, 170, 200, 120).fillEllipse(570, 170, 200, 120);
    g.fillStyle(0x4f9a4f, 1).fillCircle(240, 70, 26).fillRect(236, 80, 8, 30);
  });
  make(scene, `${k}_cloud`, 160, 70, (g) => {
    g.fillStyle(0xffffff, 0.95).fillEllipse(50, 45, 80, 40).fillEllipse(95, 35, 90, 56).fillEllipse(125, 48, 60, 34);
  });
}
