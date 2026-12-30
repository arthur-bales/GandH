import type { LevelDefinition } from './types';
import { THEMES } from './themes';

/**
 * Prototype test level — exercises every mechanic. Pure data: no logic here.
 * Ground top is at y = 920.
 *
 *  A  start, steps, one-way platform, thorns (hurt), pit
 *  B  crate to push against a high ledge (human), hidden biscuit (dog sniff)
 *  C  lever (human) opening gate 1 on the ledge
 *  D  narrow tunnel (dog only) → dig spot + bell (bark) opening gate 2 for the human
 *  E  moving platform over a large pit → goal (both characters needed)
 */
const G = 920;

export const testLevel: LevelDefinition = {
  id: 'test',
  name: 'Niveau de test',
  width: 6600,
  height: 1280,
  theme: THEMES.meadow,
  startCharacter: 'human',
  spawns: { human: { x: 180, y: G }, dog: { x: 280, y: G } },

  platforms: [
    // --- A ---
    { x: 0, y: G, width: 1400, height: 400, style: 'ground' },
    { x: 700, y: G - 100, width: 220, height: 100, style: 'ground' },
    { x: 1000, y: G - 210, width: 200, height: 24, style: 'floating', oneWay: true },
    // pit 1400 → 1540
    // --- B / C ---
    { x: 1540, y: G, width: 760, height: 400, style: 'ground' },
    { x: 2300, y: G - 200, width: 1100, height: 600, style: 'ground' }, // high ledge
    // --- D ---
    { x: 3400, y: G, width: 1400, height: 400, style: 'ground' },
    { x: 3800, y: 0, width: 200, height: G - 330, style: 'rock' }, // wall above the tunnel / gate 2
    { x: 4380, y: G - 150, width: 180, height: 24, style: 'floating', oneWay: true },
    // pit 4800 → 5500 (moving platform)
    // --- E ---
    { x: 5500, y: G, width: 1100, height: 400, style: 'ground' },
    { x: 5700, y: G - 140, width: 200, height: 24, style: 'floating', oneWay: true },
    { x: 5960, y: G - 260, width: 180, height: 24, style: 'floating', oneWay: true },
  ],

  objects: [
    { type: 'sign', x: 120, y: G, text: '←/→ ou A/D · Espace : sauter\nTAB : changer de perso · E : interagir' },
    // A
    { type: 'biscuit', x: 480, y: G - 50 },
    { type: 'biscuit', x: 600, y: G - 50 },
    { type: 'biscuit', x: 810, y: G - 150 },
    { type: 'biscuit', x: 1100, y: G - 270 },
    { type: 'hazard', x: 1230, y: G - 34, width: 90, height: 34 },
    { type: 'biscuit', x: 1470, y: G - 190 },
    // B
    { type: 'checkpoint', x: 1620, y: G },
    { type: 'sign', x: 1700, y: G, text: 'Georges : pousse la caisse\ncontre le rebord pour monter' },
    { type: 'crate', x: 1880, y: G - 80, size: 80 },
    { type: 'biscuit', x: 2080, y: G - 120, hidden: true },
    { type: 'biscuit', x: 2200, y: G - 60, hidden: true },
    { type: 'sign', x: 2000, y: G, text: 'Harley : R pour renifler\nles petits gâteaux cachés' },
    // C
    { type: 'biscuit', x: 2380, y: G - 260 },
    { type: 'lever', x: 2560, y: G - 200, targets: ['gate1'] },
    { type: 'sign', x: 2460, y: G - 200, text: 'Georges : E pour\nactiver le levier' },
    { type: 'gate', id: 'gate1', x: 2900, y: G - 520, width: 36, height: 320 },
    { type: 'biscuit', x: 3100, y: G - 260 },
    { type: 'checkpoint', x: 3250, y: G - 200 },
    // D
    { type: 'sign', x: 3600, y: G, text: 'Seul Harley passe\ndans le tunnel' },
    { type: 'narrowPassage', x: 3800, y: G - 72, width: 200, height: 72 },
    { type: 'gate', id: 'gate2', x: 3800, y: G - 330, width: 200, height: 258 },
    { type: 'biscuit', x: 3900, y: G - 36 },
    { type: 'digSpot', x: 4180, y: G, reward: 'biscuit' },
    { type: 'biscuit', x: 4470, y: G - 210 },
    { type: 'barkTarget', x: 4640, y: G, targets: ['gate2'], radius: 220 },
    { type: 'sign', x: 4300, y: G, text: 'Harley : E pour creuser\nB pour aboyer' },
    // E
    { type: 'checkpoint', x: 4720, y: G },
    {
      type: 'movingPlatform',
      x: 4820,
      y: G - 30,
      width: 160,
      height: 28,
      to: { x: 5320, y: G - 30 },
      speed: 140,
      wait: 0.6,
      startsActive: true,
    },
    { type: 'biscuit', x: 5150, y: G - 160 },
    { type: 'biscuit', x: 5800, y: G - 200 },
    { type: 'biscuit', x: 6050, y: G - 320 },
    { type: 'goal', x: 6280, y: G - 220, width: 260, height: 220 },
  ],
};
