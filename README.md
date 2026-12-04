# Georges & Harley — prototype plateformer 2D (Phase 1)

Prototype technique : Phaser 3 + TypeScript + Vite, Arcade Physics.

```bash
npm install
npm run dev          # http://localhost:5173  (accessible depuis le téléphone sur le même réseau)
npm run build        # build de production dans dist/
```

URL utiles : `?anims` ouvre directement le banc de test des animations, `?play` (ou `?level=test`) saute l'écran d'accueil.

## Contrôles

| Action | PC | Mobile |
|---|---|---|
| Se déplacer | ← / → ou A / D (Q / D en AZERTY) | ◀ ▶ |
| Sauter | Espace (ou ↑ / W / Z) | ⤒ |
| Changer de personnage | TAB | ⇄ |
| Interagir (levier, creuser…) | E | ✋ |
| Aboyer / Renifler (Harley) | B / R | 🔊 / 👃 |
| Pause (menu : reprendre, recommencer, menu principal…) | P / Échap | II |
| Banc de test des animations | V | menu pause |
| Debug des hitbox | F1 | — |

## Spritesheets

Les planches sources (fond vert) sont dans `art/source/<personnage>/<animation>.jpg`.
`npm run sprites` (Python 3 + Pillow + numpy + scipy) :

1. détoure le fond vert et retire le débordement de vert sur les contours ;
2. détecte chaque frame (vérifie le nombre attendu, erreur sinon) ;
3. remet toutes les planches à la même échelle (elles n'étaient pas dessinées à la même taille) ;
4. place chaque frame dans une cellule identique pour toutes les animations du personnage, pieds sur la même ligne ;
5. exporte une bande WebP sans perte par animation dans `public/assets/characters/…` et un manifeste
   `src/config/generated/<perso>.sprites.json` (taille des cellules, nombre de frames, ancrage).

`python3 tools/preview_sprites.py human out.png` génère une planche de contrôle.

Écran d'accueil : `python3 tools/process_ui.py` (fond + logo détouré, sources dans `art/source/ui/`).

| Personnage | Cellule | Animations (frames) |
|---|---|---|
| Harley (chien) | 264×228 | idle 6, run 6, jump 4, fall 2, landing 3, hurt 3, interact 4, bark 4, sniff 5, dig 5 |
| Georges (humain) | 272×296 | idle 6, run 8, jump 4, fall 2, landing 3, hurt 3, interact 4, death 5 |

Réglages (fps, boucle, frames utilisées, fallback, priorité) : `src/config/animations.ts`.
Physique et capacités : `src/config/characters.ts`. Touches : `src/config/controls.ts`.

## Architecture

```
src/
  config/       réglages centralisés (personnages, animations, assets, contrôles, caméra)
  core/         chargement des assets, bus d'événements
  input/        clavier + tactile fusionnés en une "InputFrame"
  characters/   Character (mouvement, coyote time, jump buffer, saut variable), Human, Dog, AnimationController
  objects/      biscuit, caisse, levier, porte, plateforme mobile, zone de creusement, cloche, décor
  systems/      changement de personnage, caméra, collecte, interactions
  levels/       format de niveau (compatible objets Tiled), thèmes, niveau de test, LevelLoader
  scenes/       Boot, Game, UI (HUD + tactile + pause), AnimViewer
public/assets/  characters/ collectibles/ objects/ backgrounds/ effects/ ui/
```

Un niveau est une pure donnée (`LevelDefinition`) : thème/tileset, plateformes, objets, liens
levier → porte, points de départ, arrivée. Aucun système ne contient de logique propre au niveau de test.
Pour ajouter un niveau : créer `src/levels/<nom>.ts` et l'enregistrer dans `src/levels/index.ts`.

## Validation

`npm run dev` puis `npm run playtest` : pilote le vrai jeu dans Chromium au clavier et vérifie 57 points
(planches, animations, déplacements, saut, absence de double saut, switching, caméra, biscuits, caisse,
levier, tunnel, creusement, aboiement, flair, plateforme mobile, chute/réapparition, arrivée).

Checklist :

- [x] Les deux personnages apparaissent, planches découpées correctement, proportions cohérentes
- [x] Idle / run / jump / fall / landing / hurt / interact / death (Georges) ; bark / sniff / dig (Harley)
- [x] Déplacement, accélération / décélération, saut à hauteur variable, double saut désactivé
- [x] Sol détecté, pas de traversée des plateformes, plateformes traversables par-dessous
- [x] Vies : 3 cœurs par personnage (ronces −1, trou −1) ; à 0 → animation de mort → réapparition au dernier checkpoint avec 3 cœurs
- [x] Plein écran : la largeur du jeu s'adapte au ratio de l'écran / à la rotation (pas de bandes noires)
- [x] Switching dans les deux sens, positions conservées, caméra qui glisse vers le personnage actif
- [x] Biscuits ramassés par les deux personnages, compteur, biscuits cachés révélés par le flair
- [x] Caisse poussée par Georges uniquement, levier par Georges uniquement, tunnel par Harley uniquement
- [x] Creusement (biscuit enterré), aboiement près de la cloche (ouvre la porte de pierre)
- [x] Plateforme mobile qui transporte les personnages, arrivée validée quand les deux y sont
- [x] PC 1280×720 et smartphone en paysage (rendu vérifié en émulation tactile 844×390)
- [ ] À tester sur un vrai téléphone (tactile multi-doigts)
