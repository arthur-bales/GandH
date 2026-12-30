import type { DecorDef, LevelDefinition } from './types';
import { THEMES } from './themes';

/**
 * Niveau 1 — « Perdu dans la forêt ». Only Harley is playable: he got lost in
 * the forest and has to find Georges, who waits at the far end.
 * Pure data. Ground top is at y = G; terrain is drawn with 64 px tiles.
 *
 *  A  0–1570     start, first jumps, island, hidden biscuit (sniff), small pit
 *  B  1570–3520  wolf traps, dig spot, bounce mushroom to a high ledge
 *  C  3520–4800  burrow under a cliff (tunnel), rune stone (bark) opening a door
 *  D  4800–5600  river gorge crossed on drifting logs
 *  E  5600–7680  islands, last trap, bonus mushroom, Georges!
 */
const G = 896;
const BOTTOM = 1280;
const ground = (x: number, x2: number, top = G) => ({ x, y: top, width: x2 - x, height: BOTTOM - top, style: 'ground' as const });

/** Decor helpers (prop names come from tools/process_forest.py). */
const back = (key: string, x: number, scale: number, y = G + 14, flipX = false, tint?: number): DecorDef => ({ key, x, y, scale, layer: 'back', flipX, tint });
const mid = (key: string, x: number, scale = 1, y = G + 8, flipX = false): DecorDef => ({ key, x, y, scale, layer: 'mid', flipX });
const front = (key: string, x: number, scale = 1, y = G + 26, flipX = false): DecorDef => ({ key, x, y, scale, layer: 'front', flipX });
const hang = (key: string, x: number, y: number, scale = 1): DecorDef => ({ key, x, y, scale, layer: 'back', anchor: 'top', sway: true });
const FAR = 0x726e90; // bluish tint for trees further away

export const forest1: LevelDefinition = {
  id: 'forest1',
  name: 'Niveau 1 — Perdu dans la forêt',
  width: 7680,
  height: BOTTOM,
  theme: THEMES.forest,
  startCharacter: 'dog',
  playable: ['dog'],
  next: 'forest2',
  spawns: { human: { x: 7420, y: G }, dog: { x: 200, y: G } },
  npcs: [{ character: 'human', x: 7440, y: G, facing: -1 }],
  story: {
    intro: ['Harley s’est perdu dans la forêt…', 'Suis la piste des petits gâteaux pour retrouver Georges !'],
    outroTitle: 'Retrouvailles !',
    outro: ['Harley a retrouvé son papa !'],
    outroImage: 'end_forest',
  },

  platforms: [
    // --- A ---
    ground(0, 1408),
    ground(704, 960, G - 64), // small step
    { x: 1030, y: G - 150, width: 170, height: 24, style: 'floating', oneWay: true, sprite: 'island_wide' }, // 86 above the step
    // pit 1408 → 1568
    // --- B + C (one continuous floor) ---
    ground(1568, 4800),
    ground(2752, 3520, G - 320), // high ledge (mushroom needed)
    { x: 3040, y: G - 410, width: 150, height: 24, style: 'floating', oneWay: true, sprite: 'island_s2' }, // 90 above the ledge
    { x: 3904, y: G - 460, width: 320, height: 388, style: 'ground' }, // cliff above the burrow
    { x: 4512, y: G - 520, width: 192, height: 320, style: 'ground' }, // cliff above the door
    // river gorge 4800 → 5600 (drifting logs)
    // --- E ---
    ground(5600, 7680),
    { x: 5900, y: G - 90, width: 150, height: 24, style: 'floating', oneWay: true, sprite: 'island_s4' },
    { x: 6130, y: G - 180, width: 150, height: 24, style: 'floating', oneWay: true, sprite: 'island_vines' },
    { x: 6360, y: G - 90, width: 150, height: 24, style: 'floating', oneWay: true, sprite: 'island_s1' },
    { x: 7000, y: G - 400, width: 170, height: 24, style: 'floating', oneWay: true, sprite: 'log_moss1' },
  ],

  objects: [
    // A — first steps
    { type: 'sign', x: 590, y: G, skin: 'sign_moss', text: 'Harley s’est perdu…\n←/→ : courir · Espace : sauter' },
    { type: 'biscuit', x: 430, y: G - 50 },
    { type: 'biscuit', x: 640, y: G - 50 },
    { type: 'biscuit', x: 830, y: G - 130 },
    { type: 'biscuit', x: 1115, y: G - 220 },
    { type: 'sign', x: 1020, y: G, skin: 'sign_moss', text: 'Ça sent bon par ici…\nR : renifler' },
    { type: 'biscuit', x: 1300, y: G - 60, hidden: true },
    { type: 'biscuit', x: 1488, y: G - 160 },

    // B — wolf traps, digging, mushroom
    { type: 'checkpoint', x: 1660, y: G, skin: 'lantern_green' },
    { type: 'sign', x: 1820, y: G, skin: 'sign_warning', text: 'Attention aux pièges\nà loup : saute par-dessus !' },
    { type: 'hazard', x: 1984, y: G - 30, width: 70, height: 30, skin: 'trap_open' },
    { type: 'biscuit', x: 2048, y: G - 190 },
    { type: 'sign', x: 2260, y: G, skin: 'sign_moss', text: 'De la terre fraîche…\nE : creuser' },
    { type: 'digSpot', x: 2400, y: G, reward: 'biscuit' },
    { type: 'sign', x: 2520, y: G, skin: 'signpost', text: 'Trop haut ! Rebondis\nsur le champignon' },
    { type: 'bouncePad', x: 2650, y: G, height: 420, skin: 'mushroom_purple_big', scale: 1.15 },
    { type: 'biscuit', x: 2650, y: G - 400 },
    { type: 'biscuit', x: 2900, y: G - 380 },
    { type: 'biscuit', x: 3115, y: G - 480 },
    { type: 'biscuit', x: 3330, y: G - 380 },

    // C — burrow and rune stone
    { type: 'checkpoint', x: 3640, y: G, skin: 'lantern_post' },
    { type: 'sign', x: 3780, y: G, skin: 'sign_moss', text: 'Un terrier ! Harley est\nassez petit pour s’y faufiler' },
    { type: 'narrowPassage', x: 3904, y: G - 72, width: 320, height: 72, style: 'burrow' },
    { type: 'biscuit', x: 4064, y: G - 36 },
    { type: 'sign', x: 4290, y: G, skin: 'sign_moss', text: 'Une pierre runique…\nB : aboyer pour la réveiller' },
    { type: 'barkTarget', x: 4420, y: G, targets: ['door'], radius: 230, skin: 'runestone' },
    { type: 'gate', id: 'door', x: 4560, y: G - 200, width: 96, height: 200, skin: 'door_arch' },
    { type: 'biscuit', x: 4740, y: G - 50 },

    // D — river gorge
    { type: 'checkpoint', x: 4730, y: G, skin: 'lantern_green' },
    { type: 'movingPlatform', x: 4830, y: G - 30, width: 160, height: 28, to: { x: 5110, y: G - 30 }, speed: 120, wait: 0.8, sprite: 'log_long1' },
    { type: 'movingPlatform', x: 5420, y: G - 70, width: 150, height: 28, to: { x: 5210, y: G - 70 }, speed: 110, wait: 0.8, sprite: 'log_vine1' },
    { type: 'biscuit', x: 5000, y: G - 170 },
    { type: 'biscuit', x: 5300, y: G - 210 },

    // E — the last stretch
    { type: 'checkpoint', x: 5720, y: G, skin: 'lantern_post' },
    { type: 'biscuit', x: 5975, y: G - 160 },
    { type: 'biscuit', x: 6205, y: G - 250 },
    { type: 'biscuit', x: 6435, y: G - 160 },
    { type: 'biscuit', x: 6560, y: G - 60, hidden: true },
    { type: 'hazard', x: 6680, y: G - 30, width: 70, height: 30, skin: 'trap_open' },
    { type: 'bouncePad', x: 6930, y: G, height: 470, skin: 'mushroom_teal', scale: 1.2 },
    { type: 'biscuit', x: 7085, y: G - 460 },
    { type: 'sign', x: 7120, y: G, skin: 'signpost', text: 'On entend quelqu’un…\nCe serait Georges ?' },
    { type: 'goal', x: 7290, y: G - 220, width: 260, height: 220, hidden: true },
  ],

  decor: [
    // far trees (behind the terrain)
    back('tree_big', 120, 1.7, G + 14, false, FAR),
    back('tree_fruit', 900, 1.6),
    back('tree_purple', 1900, 1.5, G + 14, false, FAR),
    back('tree_big', 2400, 1.5, G + 14, true),
    back('tree_fruit', 3250, 1.4, G - 306, true, FAR),
    back('tree_purple', 3700, 1.6),
    back('tree_big', 5850, 1.7, G + 14, false, FAR),
    back('tree_fruit', 6560, 1.5, G + 14, true),
    back('tree_purple', 7250, 1.5, G + 14, true, FAR),
    back('tree_big', 7600, 1.6),
    // bushes, stumps, rocks, flowers (behind the characters)
    mid('bush_round', 60, 1.2), mid('stump_moss', 470, 0.8), mid('flower_pink', 760, 0.7, G - 56),
    mid('bush', 1340, 0.9), mid('mushrooms_brown', 1250, 0.8), mid('rocks1', 1610, 0.9),
    mid('bush_round', 2180, 1.0), mid('fence1', 2330, 0.8), mid('mushroom_red', 2840, 0.8, G - 312),
    mid('bush', 3460, 0.9, G - 312), mid('stump', 3570, 0.9), mid('statue', 4200, 0.9, G - 452),
    mid('mushrooms_purple', 4340, 0.9), mid('rocks_moss1', 4660, 0.8),
    mid('fence2', 5680, 0.8), mid('flower_pink', 5880, 0.8), mid('chest', 6270, 0.75),
    mid('mushroom_flat', 6610, 0.9), mid('bush_round', 6880, 1.0), mid('stump_hollow', 7320, 0.9, G + 8, true),
    mid('flowers', 7520, 1.0),
    // things hanging from the islands / cliffs
    hang('vines1', 1115, G - 130, 0.9), hang('vines2', 3115, G - 390, 0.8),
    hang('vines4', 3990, G - 72 - 40, 0.8), hang('vines1', 4600, G - 210, 0.7),
    hang('roots_strip', 4720, G - 6, 0.35), hang('vines2', 6205, G - 158, 0.8),
    hang('roots_strip', 5650, G - 6, 0.35),
    // darkness at the bottom of the pits (instead of seeing the backdrop through)
    { key: 'pit_shade', x: 1488, y: BOTTOM, scale: 170 / 16, scaleY: 440 / 256, layer: 'mid' },
    { key: 'pit_shade', x: 5200, y: BOTTOM, scale: 810 / 16, scaleY: 440 / 256, layer: 'mid' },
    // foreground grass (in front of the characters)
    front('grass_tuft', 260, 1.1), front('grass_tuft', 1000, 1.0, G + 26, true), front('grass_tuft', 1800, 1.1),
    front('plant_leaves', 2470, 0.6), front('grass_tuft', 3700, 1.0, G + 26, true), front('grass_tuft', 4420, 1.1),
    front('grass_tuft', 5760, 1.0), front('plant_leaves', 6300, 0.6), front('grass_tuft', 7200, 1.1, G + 26, true),
  ],
};
