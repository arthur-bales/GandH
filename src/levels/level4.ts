import type { BossLevelDefinition } from './types';

/**
 * Niveau 4 — « Le canapé de la discorde ». Back home, a very muscular chihuahua
 * has taken the couch. Harley gets it back. The fight itself (moves, timings,
 * health) is tuned in src/config/boss.ts.
 */
export const level4: BossLevelDefinition = {
  kind: 'boss',
  id: 'level4',
  name: 'Le canapé de la discorde',
  story: {
    intro: [
      { who: 'boss', text: 'Personne ne monte sur MON canapé !' },
      { who: 'dog', text: 'Wouf ! (C’est ce qu’on va voir.)' },
    ],
    taunts: ['C’est MON canapé !', 'Même pas peur !', 'Viens là, la serpillière !', 'T’as vu ces muscles ?', 'Trop lent, le toutou !', 'Grrr… Je suis la reine !'],
    help: {
      keys: 'Saute (Espace) par-dessus ses charges · Aboie (B) quand elle est essoufflée ★',
      touch: 'Saute par-dessus ses charges · ABOIE quand elle est essoufflée ★',
    },
    outroTitle: 'Le salon est à nouveau à Harley !',
    outro: ['Poopy fait la sieste… par terre !'],
    outroImage: 'end_level4',
    outroLayout: { x: 0.2, y: 0.18, buttonsY: 0.36 },
    defeatTitle: 'Harley est K.O. !',
    defeat: 'Elle garde son canapé… pour l’instant !',
  },
  // last level of the game: nothing after it
};
