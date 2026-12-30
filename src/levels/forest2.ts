import type { DecorDef, LevelDefinition } from './types';
import { THEMES } from './themes';

/**
 * Niveau 2 — « Retrouver le Trafic ». Harley and Georges are together again and
 * must reach their van at the edge of the forest. Teaches the character switch:
 * every section needs the other character at some point.
 * Pure data. Ground top is at y = G; terrain is drawn with 64 px tiles.
 *
 *  1  0–1700      start next to the reunion stump, safe area to try switching
 *  2  1700–2750   rock wall: Harley crawls through the burrow, barks at the rune stone, the rocks lift for Georges
 *  3  2750–4600   Georges pushes a stone block to a ledge, pulls the lever: the log starts drifting over the gorge
 *  4  4600–6900   wolf traps, a cliff (Georges climbs with a block, Harley crawls under), islands, mushroom
 *  5  6900–7800   last puzzle: Georges holds the pressure plate, Harley goes through the hatch and barks
 *  6  7800–9600   the forest opens up… the Trafic!
 */
const G = 896;
const BOTTOM = 1280;
const ground = (x: number, x2: number, top = G) => ({ x, y: top, width: x2 - x, height: BOTTOM - top, style: 'ground' as const });
const island = (x: number, y: number, sprite: string, width = 150) => ({ x, y, width, height: 24, style: 'floating' as const, oneWay: true, sprite });

const back = (key: string, x: number, scale: number, y = G + 14, flipX = false, tint?: number): DecorDef => ({ key, x, y, scale, layer: 'back', flipX, tint });
const mid = (key: string, x: number, scale = 1, y = G + 8, flipX = false): DecorDef => ({ key, x, y, scale, layer: 'mid', flipX });
const front = (key: string, x: number, scale = 1, y = G + 26, flipX = false): DecorDef => ({ key, x, y, scale, layer: 'front', flipX });
const hang = (key: string, x: number, y: number, scale = 1): DecorDef => ({ key, x, y, scale, layer: 'back', anchor: 'top', sway: true });
const light = (x: number, y: number, scale: number, alpha = 0.22): DecorDef => ({ key: 'soft_glow', x, y, scale, layer: 'back', tint: 0xffe2a0, alpha, blend: 'add', anchor: 'top' });
const FAR = 0x726e90;

export const forest2: LevelDefinition = {
  id: 'forest2',
  name: 'Niveau 2 — Retrouver le Trafic',
  width: 9600,
  height: BOTTOM,
  theme: THEMES.forest,
  startCharacter: 'human',
  playable: ['human', 'dog'],
  spawns: { human: { x: 260, y: G }, dog: { x: 170, y: G } },
  story: {
    intro: ['On doit retrouver le Trafic.', 'Il doit être quelque part à la sortie de la forêt !'],
    outroTitle: 'Enfin ! On peut rentrer !',
    outro: ['Harley et Georges ont retrouvé le Trafic.'],
    outroImage: 'end_trafic',
    // left half of the windscreen (empty seats) and the bonnet: Georges and Harley stay visible
    outroLayout: { x: 0.22, y: 0.4, buttonsY: 0.6 },
  },
  exitVehicle: { key: 'trafic', x: 8900, y: G, scale: 0.62 },
  next: 'road3',

  platforms: [
    // --- 1 + 2 + 3 (one floor up to the gorge) ---
    ground(0, 3800),
    ground(700, 960, G - 64), // small step
    island(1000, G - 150, 'island_wide', 170), // 86 above the step
    { x: 1980, y: G - 600, width: 128, height: 340, style: 'ground' }, // rock wall above the stones / burrow
    island(2520, G - 100, 'island_s1'),
    ground(3200, 3560, G - 180), // ledge: Georges + stone block
    island(3330, G - 280, 'island_s3'), // 100 above the ledge
    // gorge 3800 → 4600 (drifting log, started by the lever)
    // --- 4 + 5 + 6 ---
    ground(4600, 9600),
    { x: 5400, y: G - 190, width: 320, height: 118, style: 'ground' }, // cliff above a burrow
    island(6000, G - 100, 'island_s4'),
    island(6220, G - 190, 'island_vines'),
    island(6440, G - 100, 'island_s1'),
    island(6700, G - 380, 'log_moss1', 170), // mushroom bonus
    { x: 7240, y: G - 600, width: 200, height: 340, style: 'ground' }, // last rock wall
    island(8150, G - 100, 'island_s5'),
  ],

  objects: [
    // 1 — start: the two of them together, safe ground to try the switch
    { type: 'hint', x: 330, y: G - 150, text: 'Change de personnage\npour explorer la forêt ! ({switch})', range: 420, done: { switched: true } },
    { type: 'sign', x: 560, y: G, skin: 'signpost', text: 'Le Trafic est garé\nà la sortie de la forêt →' },
    { type: 'biscuit', x: 450, y: G - 50 },
    { type: 'biscuit', x: 830, y: G - 130 },
    { type: 'biscuit', x: 1085, y: G - 220 },
    { type: 'biscuit', x: 1260, y: G - 60, hidden: true },
    { type: 'hint', x: 1260, y: G - 105, for: 'dog', text: 'Ça sent le petit gâteau…\n{sniff} : renifler', range: 190, done: { passed: { who: 'dog', x: 1600 } } },
    { type: 'biscuit', x: 1430, y: G - 50 },

    // 2 — first cooperation: the burrow and the rune stone
    { type: 'checkpoint', x: 1700, y: G, skin: 'lantern_green' },
    { type: 'hint', x: 1870, y: G - 150, for: 'human', text: 'Trop étroit pour Georges…\nEssaie avec Harley ! ({switch})', range: 280, done: { opened: 'rocks1' } },
    { type: 'hint', x: 1880, y: G - 105, for: 'dog', text: 'Harley peut passer ici !', range: 280, done: { passed: { who: 'dog', x: 2110 } } },
    { type: 'gate', id: 'rocks1', x: 1980, y: G - 260, width: 128, height: 188, skin: 'stone_block', tile: true },
    { type: 'narrowPassage', x: 1980, y: G - 72, width: 128, height: 72, style: 'burrow' },
    { type: 'biscuit', x: 2044, y: G - 36 },
    { type: 'barkTarget', x: 2300, y: G, targets: ['rocks1'], radius: 200, skin: 'runestone' },
    { type: 'hint', x: 2300, y: G - 105, for: 'dog', text: '{bark} : aboyer !', range: 230, done: { opened: 'rocks1' } },
    { type: 'hint', x: 2280, y: G - 105, for: 'dog', text: 'La voie est libre !\nVa chercher Georges ({switch})', range: 320, after: { opened: 'rocks1' }, done: { passed: { who: 'human', x: 2110 } } },
    { type: 'biscuit', x: 2450, y: G - 50 },
    { type: 'biscuit', x: 2595, y: G - 170 },

    // 3 — the stone block, the lever and the drifting log
    { type: 'checkpoint', x: 2720, y: G, skin: 'lantern_post' },
    { type: 'crate', x: 2900, y: G - 80, size: 80, skin: 'stone_block' },
    { type: 'hint', x: 2960, y: G - 150, for: 'human', text: 'Pousse le rocher\ncontre le rebord', range: 300, done: { passed: { who: 'human', x: 3200, maxY: G - 150 } } },
    { type: 'hint', x: 2990, y: G - 105, for: 'dog', text: 'Trop lourd pour Harley…\nEssaie avec Georges !', range: 300, done: { passed: { who: 'human', x: 3200, maxY: G - 150 } } },
    { type: 'biscuit', x: 3260, y: G - 240 },
    { type: 'biscuit', x: 3405, y: G - 350 },
    { type: 'lever', x: 3470, y: G - 180, targets: ['bridge'], skin: 'forest' },
    { type: 'hint', x: 3700, y: G - 150, text: 'Il faudrait faire bouger\nce tronc… Un levier ?', range: 200, done: { opened: 'bridge' } },
    { id: 'bridge', type: 'movingPlatform', x: 3820, y: G - 30, width: 160, height: 28, to: { x: 4420, y: G - 30 }, speed: 120, wait: 0.9, startsActive: false, sprite: 'log_long1' },
    { type: 'biscuit', x: 4030, y: G - 160 },
    { type: 'biscuit', x: 4250, y: G - 170 },
    { type: 'hint', x: 4760, y: G - 150, text: 'N’oublie pas ton copain !\n({switch})', range: 320, after: { passed: { who: 'any', x: 4600 } }, done: { passed: { who: 'both', x: 4600 } } },

    // 4 — traps, the cliff (two ways), islands, mushroom
    { type: 'checkpoint', x: 4700, y: G, skin: 'lantern_green' },
    { type: 'digSpot', x: 4830, y: G, reward: 'biscuit' },
    { type: 'hazard', x: 4970, y: G - 30, width: 70, height: 30, skin: 'trap_open' },
    { type: 'biscuit', x: 5005, y: G - 170 },
    // stops short of the cliff: against it, the block would close the burrow and lock its biscuit away from Harley
    { type: 'crate', x: 5130, y: G - 80, size: 80, skin: 'stone_block', stopX: 5305 },
    { type: 'hint', x: 5290, y: G - 255, for: 'human', text: 'Un rocher pour grimper…', range: 300, done: { passed: { who: 'human', x: 5400, maxY: G - 150 } } },
    { type: 'hint', x: 5330, y: G - 105, for: 'dog', text: 'Harley passe en dessous !', range: 260, done: { passed: { who: 'dog', x: 5720 } } },
    { type: 'narrowPassage', x: 5400, y: G - 72, width: 320, height: 72, style: 'burrow' },
    { type: 'biscuit', x: 5560, y: G - 36 },
    { type: 'biscuit', x: 5560, y: G - 250 },
    { type: 'checkpoint', x: 5820, y: G, skin: 'lantern_post' },
    { type: 'hazard', x: 6150, y: G - 30, width: 70, height: 30, skin: 'trap_open' },
    { type: 'hazard', x: 6370, y: G - 30, width: 70, height: 30, skin: 'trap_open' },
    { type: 'biscuit', x: 6075, y: G - 170 },
    { type: 'biscuit', x: 6295, y: G - 260 },
    { type: 'biscuit', x: 6515, y: G - 170 },
    { type: 'bouncePad', x: 6640, y: G, height: 430, skin: 'mushroom_teal', scale: 1.2 },
    { type: 'biscuit', x: 6785, y: G - 440 },
    { type: 'biscuit', x: 6880, y: G - 60, hidden: true },

    // 5 — last puzzle: Georges holds the plate, Harley goes through and barks
    { type: 'checkpoint', x: 6960, y: G, skin: 'lantern_green' },
    { type: 'pressurePlate', x: 7070, y: G, targets: ['hatch'] },
    { type: 'gate', id: 'hatch', x: 7240, y: G - 72, width: 46, height: 72, skin: 'door_wood' },
    { type: 'gate', id: 'final', x: 7240, y: G - 260, width: 200, height: 188, skin: 'stone_block', tile: true },
    { type: 'narrowPassage', x: 7240, y: G - 72, width: 200, height: 72, style: 'burrow' },
    { type: 'hint', x: 7070, y: G - 150, for: 'human', text: 'Une dalle ! Georges est\nassez lourd pour l’enfoncer', range: 240, done: { opened: 'hatch' } },
    { type: 'hint', x: 7150, y: G - 105, for: 'dog', text: 'La trappe est fermée…\nGeorges doit tenir la dalle', range: 220, done: { opened: 'hatch' } },
    { type: 'hint', x: 7070, y: G - 150, for: 'human', text: 'Reste sur la dalle\net envoie Harley ! ({switch})', range: 240, after: { opened: 'hatch' }, done: { passed: { who: 'dog', x: 7440 } } },
    { type: 'hint', x: 7170, y: G - 105, for: 'dog', text: 'Vite, dans le terrier !', range: 200, after: { opened: 'hatch' }, done: { passed: { who: 'dog', x: 7440 } } },
    { type: 'biscuit', x: 7340, y: G - 36 },
    { type: 'barkTarget', x: 7640, y: G, targets: ['final', 'hatch'], radius: 210, skin: 'runestone' },
    { type: 'hint', x: 7640, y: G - 105, for: 'dog', text: '{bark} : réveille la pierre !', range: 230, done: { opened: 'final' } },
    { type: 'hint', x: 7600, y: G - 105, for: 'dog', text: 'Va chercher Georges !\n({switch})', range: 320, after: { opened: 'final' }, done: { passed: { who: 'human', x: 7440 } } },
    { type: 'biscuit', x: 7520, y: G - 50 },
    { type: 'biscuit', x: 7780, y: G - 60, hidden: true },

    // 6 — the forest opens up: the Trafic
    { type: 'checkpoint', x: 7920, y: G, skin: 'lantern_post' },
    { type: 'biscuit', x: 7990, y: G - 50 },
    { type: 'biscuit', x: 8225, y: G - 170 },
    { type: 'sign', x: 8060, y: G, skin: 'signpost', text: 'Sortie de la forêt' },
    { type: 'biscuit', x: 8480, y: G - 50 },
    { type: 'hint', x: 8640, y: G - 150, text: 'Le Trafic ! Il faut\nqu’ils montent tous les deux', range: 260, done: { passed: { who: 'both', x: 8560 } } },
    { type: 'goal', x: 8560, y: G - 260, width: 680, height: 260, hidden: true },
  ],

  decor: [
    // far trees: dense at first, thinning out toward the exit
    back('tree_big', 60, 1.7, G + 14, false, FAR),
    back('tree_fruit', 700, 1.6, G + 14, true),
    back('tree_purple', 1450, 1.5, G + 14, false, FAR),
    back('tree_big', 2250, 1.5),
    back('tree_purple', 2900, 1.4, G + 14, true, FAR),
    back('tree_fruit', 3420, 1.4, G - 166, false, FAR),
    back('tree_big', 4800, 1.6, G + 14, true, FAR),
    back('tree_fruit', 5300, 1.5),
    back('tree_purple', 6150, 1.5, G + 14, false, FAR),
    back('tree_big', 6820, 1.6, G + 14, true),
    back('tree_fruit', 7700, 1.3, G + 14, false, FAR),
    back('tree_small', 8320, 1.4, G + 14, true),
    back('tree_small', 9450, 1.2, G + 14, false, FAR),
    // sunlight coming through as the forest opens up
    light(8200, -120, 9, 0.16),
    light(8900, -200, 13, 0.2),
    light(9400, -150, 10, 0.18),
    // bushes, stumps, rocks, flowers
    mid('stump_hollow', 90, 0.9, G + 8, true), mid('flowers', 380, 0.9), mid('bush_round', 640, 1.1),
    mid('mushrooms_brown', 1180, 0.8), mid('rocks_moss1', 1560, 0.9), mid('bush', 1840, 0.9),
    mid('statue', 2420, 0.8), mid('fence1', 2650, 0.8), mid('mushroom_red', 3290, 0.8, G - 172),
    mid('rocks1', 3080, 0.9), mid('bush_round', 3700, 0.9),
    mid('mushrooms_purple', 4660, 0.9), mid('stump', 5250, 0.85, G - 182), mid('bush', 5900, 0.9),
    mid('flower_pink', 6560, 0.8), mid('rocks2', 6930, 0.8), mid('mushroom_flat', 7540, 0.9),
    mid('fence2', 8060, 0.8), mid('flowers', 8560, 1.0), mid('fence_small', 9260, 0.9), mid('flower_pink', 9420, 0.9),
    // hanging vines / roots
    hang('vines4', 2044, G - 72 - 40, 0.8), hang('vines1', 1085, G - 130, 0.9), hang('vines2', 3405, G - 260, 0.8),
    hang('roots_strip', 3770, G - 6, 0.35), hang('roots_strip', 4630, G - 6, 0.35),
    hang('vines1', 5560, G - 72 - 40, 0.8), hang('vines2', 6295, G - 168, 0.8), hang('vines4', 7340, G - 72 - 40, 0.8),
    // darkness at the bottom of the gorge
    { key: 'pit_shade', x: 4200, y: BOTTOM, scale: 810 / 16, scaleY: 440 / 256, layer: 'mid' },
    // foreground grass
    front('grass_tuft', 240, 1.1), front('grass_tuft', 1320, 1.0, G + 26, true), front('plant_leaves', 2560, 0.6),
    front('grass_tuft', 3640, 1.0), front('grass_tuft', 4900, 1.1, G + 26, true), front('plant_leaves', 5900, 0.6),
    front('grass_tuft', 6700, 1.0), front('grass_tuft', 7560, 1.1, G + 26, true), front('grass_tuft', 8300, 1.0),
    front('grass_tuft', 9500, 1.1),
  ],
};
