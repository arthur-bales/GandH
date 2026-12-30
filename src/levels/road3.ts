import type { DrivingEnemyDef, DrivingLevelDefinition, DrivingPropDef } from './types';

/**
 * Niveau 3 — « Sur la route du retour ». Georges and Harley drive the Trafic home
 * and clear the protesters off the country road. Pure data (x in px along the road).
 *
 *  1  0–2100        departure: dialog, controls, calm road
 *  2  2100–5000     first protesters, one at a time, well spaced
 *  3  5000–11800    groups, a walker, a speed-camera zone, two bumps, biscuits
 *  4  11800–17800   trials section: obstacles to jump, a double bump
 *  5  17800–23600   last stretch: marchers, dense groups, a last jump
 *  6  23600–25800   arrival: the van stops in front of the house
 *
 * Jumps: the pedals tilt the van in the air (DRIVING.trial) and an obstacle can only be
 * cleared with a good run-up. Each one has a checkpoint ≥ 1000 px before its bump: enough
 * run-up from a standstill.
 */

const one = (x: number, kind: DrivingEnemyDef['kind'] = 'static', extra: Partial<DrivingEnemyDef> = {}): DrivingEnemyDef => ({ x, kind, ...extra });
/** `n` protesters standing shoulder to shoulder. */
const group = (x: number, n: number, gap = 85): DrivingEnemyDef[] =>
  Array.from({ length: n }, (_, i) => ({ x: x + i * gap, kind: 'static' as const, pose: i % 2 ? ('sign_small' as const) : ('sign_tall' as const) }));
/** A line of biscuits on the van's way. */
const trail = (x: number, n: number, gap = 110, h = 70) => Array.from({ length: n }, (_, i) => ({ x: x + i * gap, h }));
/**
 * Biscuits in an arc above a bump, on the flight path of the van leaving its top
 * fast (measured in game: take-off ≈ +300, apex ≈ +640, landing ≈ +1100). Missed
 * when the van rolls over the bump too slowly.
 */
const arc = (bumpX: number) => [
  { x: bumpX + 480, lift: 318 },
  { x: bumpX + 620, lift: 345 },
  { x: bumpX + 760, lift: 335 },
  { x: bumpX + 900, lift: 280 },
];

const BUMPS = [5500, 11100, 13250, 15550, 16650, 21600];
/** The bump of the last stretch. */
const LAST = BUMPS[5];

// --- scenery: hand-placed landmarks + a regular, seeded filling of the verge
const landmarks: DrivingPropDef[] = [
  { key: 'sign_arrow', x: 1050 },
  { key: 'lamp', x: 1500 },
  { key: 'sign_warning', x: BUMPS[0] - 260 },
  { key: 'sign_speed', x: 8240 },
  { key: 'shop', x: 8850 },
  { key: 'sign_speed', x: 9760 },
  { key: 'sign_warning', x: BUMPS[1] - 260 },
  { key: 'sign_arrow', x: 11950 },
  { key: 'sign_warning', x: BUMPS[2] - 260 },
  { key: 'sign_warning', x: BUMPS[3] - 260 },
  { key: 'sign_arrow', x: 17950 },
  { key: 'sign_warning', x: LAST - 260 },
  { key: 'sign_arrow', x: 23300 },
];
const POOL = ['pine4', 'pine5', 'pine_bush', 'tree_pine', 'pines_sign', 'bush_pair', 'bush_long', 'bush3', 'bush4', 'lamp2', 'lamp3', 'lamp4', 'guardrail', 'guardrail2', 'fence_wood', 'fence_wood2', 'fence_metal', 'rocks_big', 'rocks_pair'];
function verge(): DrivingPropDef[] {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const out: DrivingPropDef[] = [];
  for (let x = 300; x < 24300; x += 230 + Math.floor(rnd() * 260)) {
    if (landmarks.some((l) => Math.abs(l.x - x) < 190)) continue;
    out.push({ key: POOL[Math.floor(rnd() * POOL.length)], x, flipX: rnd() < 0.3 });
  }
  return out;
}

export const road3: DrivingLevelDefinition = {
  kind: 'driving',
  id: 'road3',
  name: 'Niveau 3 — Sur la route du retour',
  width: 25800,
  startX: 420,
  lines: [760, 24350],
  bumps: BUMPS,
  obstacles: [
    { x: BUMPS[1] + 850, kind: 'log' },
    { x: BUMPS[2] + 850, kind: 'rocks' },
    { x: BUMPS[4] + 850, kind: 'log' },
    { x: LAST + 850, kind: 'rocks' },
  ],
  checkpoints: [4300, 9800, 12350, 14450, 17900, 20200],
  enemies: [
    // 2 — first protesters, isolated
    one(2700), one(3700, 'static', { pose: 'sign_small' }), one(4600),
    // 3 — the road gets busier
    ...group(6900, 2),
    one(7700, 'pacer', { range: 160, speed: 70 }),
    one(9150, 'static', { pose: 'sign_small' }), // inside the speed-camera zone
    ...group(10050, 3),
    // 5 — last stretch (nobody in the trials section: the road itself is the enemy)
    one(18700, 'marcher', { speed: 110 }),
    ...group(19300, 3),
    one(19700, 'pacer', { range: 160, speed: 100 }),
    ...group(20800, 2),
    one(21250, 'static', { pose: 'sign_small' }),
    ...group(22900, 4, 80),
    one(23350, 'marcher', { speed: 130 }),
  ],
  biscuits: [
    ...trail(1400, 4),
    ...trail(3100, 2),
    ...trail(4050, 2),
    ...arc(BUMPS[0]),
    ...trail(7250, 3),
    { x: 8550, h: 70 }, { x: 8850, h: 70 }, { x: 9450, h: 70 },
    ...arc(BUMPS[1]),
    ...trail(12500, 3),
    ...arc(BUMPS[2]),
    ...arc(BUMPS[3]).slice(0, 2),
    ...arc(BUMPS[4]),
    ...trail(18150, 3),
    ...trail(20150, 2),
    ...arc(LAST),
    ...trail(23800, 3),
  ],
  speedZones: [{ x0: 8300, x1: 9750, limit: 60, fine: 2 }],
  props: [...landmarks, ...verge()],
  hints: [
    { x: 2050, text: 'Écrase les manifestants LFI !' },
    { x: 5000, text: 'En l’air, lâche les pédales : le van se remet à plat !' },
    { x: 8050, text: 'Radar : 60 km/h maximum !' },
    { x: 9950, text: 'Tronc sur la route : fonce et saute !' },
    { x: 12300, text: 'Éboulement ! Garde le van bien à plat !' },
    { x: 14450, text: 'Double bosse : garde ton élan !' },
    { x: 17950, text: 'Dernière ligne droite !' },
  ],
  house: { x: 25150, stopX: 24860 },
  arrivalX: 24150,
  story: {
    dialog: [
      { who: 'human', text: 'Bon, cette fois, on rentre à la maison.' },
      { who: 'dog', text: 'Wouf !' },
    ],
    outroTitle: 'Enfin à la maison !',
    outro: ['Georges et Harley sont bien rentrés.'],
    outroImage: 'end_road',
    // the quiet street on the left, above the placards
    outroLayout: { x: 0.17, y: 0.18, buttonsY: 0.37 },
    // comic page that tells how level 4 starts
    nextIntroImage: 'story_level4',
  },
  next: 'level4',
};
