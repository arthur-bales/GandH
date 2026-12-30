# Georges & Harley — prototype plateformer 2D (Phase 1)

Prototype technique : Phaser 3 + TypeScript + Vite, Arcade Physics.

```bash
npm install
npm run dev          # http://localhost:5173  (accessible depuis le téléphone sur le même réseau)
npm run build        # build de production dans dist/
```

URL utiles : `?anims` ouvre directement le banc de test des animations, `?play` (ou `?level=forest1`) saute l'écran d'accueil,
`?level=test` ouvre le niveau de test (les deux personnages, toutes les mécaniques).

## Plein écran sur iPhone

Safari ne permet pas aux pages web de masquer ses barres sur iPhone. Il faut ajouter le jeu à l'écran d'accueil
(Partager, puis « Sur l'écran d'accueil ») et le lancer depuis son icône. L'écran « Tourne ton téléphone » l'explique.
L'image passe sous l'encoche ; `src/ui/safeArea.ts` garde les boutons et les compteurs à côté.
Bug connu d'iOS 27 (WebKit 336512) : lancé téléphone déjà à l'horizontale, le jeu peut laisser une bande vide ;
le remettre à la verticale puis à l'horizontale la fait disparaître.
Test : `node tests/fullscreen.cjs`.

## Niveau 1 — Perdu dans la forêt

Harley s'est perdu dans la forêt et doit retrouver Georges, qui l'attend au bout du niveau. Seul Harley
est jouable (le bouton de changement de personnage est masqué). Au programme : flair (biscuits cachés),
pièges à loup, creusement, champignon rebondissant vers une corniche, terrier sous une falaise,
pierre runique qu'un aboiement réveille pour ouvrir une porte, rondins qui dérivent au-dessus d'un ravin,
puis les retrouvailles. 21 biscuits. Données : `src/levels/forest1.ts`.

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

Boutons tactiles pixel art : `python3 tools/process_buttons.py` (planche `art/source/ui/buttons.jpg` → `public/assets/ui/btn_*.webp` ;
le bouton « gueet » de la planche n'est pas utilisé).

## Décors de la forêt

`npm run decor` (`tools/process_forest.py`, sources dans `art/source/forest/`) :

- `platforms.jpg` : la grille de terrain 8×3 (cellules de 256 px) devient un atlas de 13 tuiles 128 px
  (herbe / terre / terre profonde, bords gauche et droit, variantes) affiché en tuiles de 64 px ;
  le reste de la planche (îlots, rondins, champignons, herbes, lianes…) est découpé par cellule ;
- `props.jpg` : arbres, souches, panneaux, lanternes, pierre runique, pièges à loup, portes,
  clôtures, coffres… repérés par composantes connexes et nommés par un point de la planche ;
- tout est détouré du fond vert, dé-verdi sur les contours, recadré et exporté en WebP à la même densité
  (×0,5) dans `public/assets/props/forest/` ; `background.jpg` → `public/assets/backgrounds/forest_bg.webp`
  (fond plein écran avec parallaxe lente) ;
- `traps.jpg` : pièges à loup ouvert / refermé (la ligne de sol qui les relie est retirée) ;
- manifeste `src/config/generated/forest.assets.json` : tailles + ligne de marche de chaque objet
  (pour poser les personnages sur les îlots, rondins et champignons).

## Rendu et effets visuels

Tous les effets sont dans `src/render/` et leurs réglages dans `src/config/visuals.ts` (un bloc par niveau).
Aucun sprite, aucune collision et aucune commande n'est modifié.

- **Éclairage** (`LightMap.ts`) : lumière ambiante, zones sombres et sources sont dessinées dans une texture
  au quart de l'écran, posée sur le niveau en « multiplier par deux » (gris moyen = image d'origine).
  La lumière ambiante évolue avec l'avancée dans le niveau. `lightFlash()` : éclat bref lié à un événement.
- **Ombres** (`Shadows.ts`) : projetées au sol, plus petites et plus pâles avec la hauteur, coupées au bord
  des plateformes, repoussées par les lampes proches.
- **Occlusion** (`forest.ts`, `road.ts`) : calculée une fois au chargement d'après la forme du niveau.
- **Profondeur et atmosphère** (`Atmosphere.ts`) : silhouettes, brume, rayons, feuillages proches, lucioles, brise.
- **Passe finale** (`GradePipeline.ts`) : bloom limité à ce qu'une lumière éclaire, relief près des lampes
  (à la place de normal maps), étalonnage, vignette. Chaque pixel reste à sa place ; l'interface n'est pas touchée.
- **Qualité** (`quality.ts`) : les effets baissent d'eux-mêmes si l'appareil ne suit pas.
  `?fx=high|medium|low` dans l'adresse impose un niveau.

`npm run playtest:visuals` vérifie que la partie est identique avec et sans effets, la netteté, les ombres et la mémoire.
Sans carte graphique, le rendu logiciel est lent : lancer `playtest` avec `'http://localhost:5173/?fx=off'`.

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
public/assets/  characters/ collectibles/ objects/ backgrounds/ effects/ sounds/ ui/
```

Un niveau est une pure donnée (`LevelDefinition`) : thème/tileset, plateformes, objets, liens
levier → porte, points de départ, arrivée. Aucun système ne contient de logique propre au niveau de test.
Pour ajouter un niveau : créer `src/levels/<nom>.ts` et l'enregistrer dans `src/levels/index.ts`.

## Validation

`npm run dev` puis `npm run playtest:forest` (23 points : Harley seul, Georges présent, flair, plantes,
creusement, champignon, terrier, pierre runique, rondins, ravin, retrouvailles) et `npm run playtest` : pilote le vrai jeu dans Chromium au clavier et vérifie 57 points
(planches, animations, déplacements, saut, absence de double saut, switching, caméra, biscuits, caisse,
levier, tunnel, creusement, aboiement, flair, plateforme mobile, chute/réapparition, arrivée).

`npm run playtest:regressions` (`tests/regressions.cjs`, 16 vérifications) : HUD reconstruit à chaque niveau
(« Niveau suivant » du niveau 1 au niveau 2, « Recommencer »), écrans de fin conservés après une rotation / un redimensionnement
(plateforme, conduite, boss), décor hors écran masqué puis réaffiché.

`npm run playtest:polish` (`tests/polish.cjs`, 22 vérifications) : Échap maintenu, temps figé en pause, même saut à 60, 144 et 240 images/s,
actions simultanées, creusement interrompu, menus pressés plusieurs fois, 100 s de touches au hasard par niveau, 20 redémarrages et 2 minutes sans jouer
(rien ne s'accumule). Le test fait avancer le jeu lui-même : son résultat ne dépend pas de la machine.

Sur une machine sans carte graphique, lancer les autres tests avec `node -r ./tests/steady.cjs tests/<nom>.cjs` : la logique reste à 60 pas par seconde.

Ressenti (« game feel »), partagé par les niveaux : `utils/Squash.ts` (étirement, dessin seulement, jamais la boîte de collision),
`utils/BodySmoother.ts` (mouvement fluide sur les écrans 90 à 240 Hz), `utils/hitStop.ts` (arrêt bref à l'impact), `utils/Fx.ts` (poussière, étincelles),
`objects/Foliage.ts` (buissons qui bougent au passage), `ui/transition.ts` (fondu entre les menus et les niveaux).

Performance : le décor statique (tuiles de terrain, arbres, îlots…) hors du champ de la caméra est masqué
(`src/utils/StaticCuller.ts`) : environ 270 objets dessinés par image au lieu de 1 150 dans la forêt.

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

## Sons

La plupart des effets sont de vrais enregistrements (`public/assets/sounds/`), listés avec leur volume dans `src/config/sounds.ts` : aboiements, biscuit croqué, creusement, portière, moteur, crissement des pneus, klaxon, coups… Quand un effet a plusieurs prises, elles alternent. Un effet sans enregistrement ou dont le fichier n'a pas pu être chargé est synthétisé en WebAudio (`src/audio/Sfx.ts`).

Les enregistrements d'origine sont dans `art/source/sounds/` ; `npm run sounds` les découpe et égalise leur volume (nécessite `ffmpeg` et `numpy`). Les auteurs et les licences sont dans [`public/assets/sounds/CREDITS.md`](public/assets/sounds/CREDITS.md) : une partie des sons (CC BY 4.0) doit être créditée, ce fichier doit donc rester avec le jeu.

Option « Son » dans le menu pause (mémorisée) : elle coupe aussi la musique.

## Musique

Chaque niveau a sa chanson, jouée en boucle (`public/assets/music/level1.mp3` à `level4.mp3`). La liste et le volume sont dans `src/config/music.ts`,
la lecture dans `src/audio/Music.ts`. Elle s'arrête pendant la pause, baisse sur l'écran de fin et continue quand on recommence le niveau.
Seule la chanson du niveau en cours est téléchargée. Pour en remplacer une (MP3, 3 dB de moins pour éviter la saturation) :

```bash
ffmpeg -i chanson.m4a -map 0:a:0 -map_metadata -1 -af volume=-3dB -c:a libmp3lame -b:a 128k public/assets/music/level1.mp3
```

Chansons fournies par Arthur, créées avec Suno.

L'écran d'accueil joue `title.mp3` (CC0, voir [`public/assets/music/CREDITS.md`](public/assets/music/CREDITS.md)). Les navigateurs interdisent le son avant un premier appui :
au premier chargement, l'écran affiche donc « Clique ou appuie sur une touche » avant le menu.

## Niveau 2 — Retrouver le Trafic

`src/levels/forest2.ts` : Harley et Georges sont jouables (TAB / bouton CHANGER). Le niveau apprend le changement de personnage :
terrier + pierre runique (Harley) qui libère le passage de Georges, rocher à pousser + levier (Georges) qui fait dériver le tronc,
falaise à deux chemins (rocher pour Georges, terrier pour Harley), dalle à pression tenue par Georges pendant que Harley passe la trappe et aboie,
puis le Trafic (`tools/process_van.py` → `public/assets/props/vehicles/trafic.webp`) qui repart avec les deux.

Nouveaux objets de niveau : `pressurePlate`, `hint` (bulles contextuelles qui disparaissent une fois l'action faite), `crate.skin`, `gate.tile`, `lever.skin`, `exitVehicle`.
Progression sauvegardée dans `localStorage` (`src/core/Progress.ts`) : niveaux débloqués et meilleurs résultats ; JOUER reprend au dernier niveau débloqué, boutons Niveau 1 / Niveau 2 sur l'écran titre.

Test : `node tests/forest2.cjs` (45 vérifications, dont le switch au toucher sur mobile).

## Niveau 3 — Sur la route du retour

`src/levels/road3.ts` : conduite arcade du Trafic sur une route à défilement horizontal, du départ jusqu'à la maison.
Le niveau suit six séquences : dialogue de départ, premiers manifestants (« Écrase les manifestants LFI ! »), section dense avec décors et biscuits, section trial (obstacles, double bosse),
dernière ligne droite intense, puis arrivée automatique devant la maison et écran de fin, qui débloque `level4` (niveau pas encore créé).

Contrôles :

| Action      | Clavier          | Mobile (appui continu, multi-touch) |
|-------------|------------------|-------------------------------------|
| Accélérer   | → / D            | GAZ                                 |
| Freiner     | ← / A / Q        | FREIN                               |
| Klaxon      | Espace           | KLAXON                              |
| Pause       | Échap / P        | bouton PAUSE                        |

Le klaxon fait sauter et immobilise un instant le manifestant devant le van.
Un méchant n'est renversé (effet cartoon, sans sang) qu'au-dessus d'une vitesse minimale, et n'est compté qu'une fois.
En dessous de cette vitesse, le van rebondit (« Trop lent ! »).
Les dos-d'âne font sauter le van, et des biscuits sont placés sur la trajectoire.

**Équilibre façon moto trial** : en l'air, GAZ lève le nez du van et FREIN le baisse, et le van se remet à plat tout seul quand on lâche les pédales.
Il faut se poser parallèle à la route : un cadran au-dessus du van montre l'inclinaison (vert = parfait, avec un petit élan en bonus,
jaune = correct, rouge = accident). Des troncs et des éboulements (`obstacles`) ne se franchissent qu'en sautant avec de l'élan (environ 95 km/h) depuis la bosse qui les précède.
Un accident coûte 1 biscuit et ramène au dernier drapeau franchi (`checkpoints`). Réglages : `DRIVING.trial`.

Dans une zone radar limitée à 60 km/h, un flash coûte des biscuits.

Architecture réutilisable (`src/driving/`) :

- `RoadManager` : ciel, parallaxe à 4 couches, route, bosses, décors, maison, profil du sol.
- `VehicleController` : physique du van, roues, suspension, effets, pilote automatique d'arrivée.
- `EnemyManager` : manifestants statiques, « pacer » ou « marcher », collisions, éjection.
- `ObstacleManager`, `CheckpointManager`, `BalanceGauge` : obstacles à sauter, drapeaux de reprise, cadran d'équilibre.
- `DrivingInput` : clavier et pédales virtuelles.
- `EngineSound` : son de moteur (deux boucles enregistrées, ralenti et haut régime, selon la vitesse).

Également :

- `src/scenes/DriveScene.ts` : la scène du niveau 3.
- `src/scenes/DrivingHUD.ts` : biscuits, compteur de méchants, compteur de vitesse, progression, pause, fin.
- `src/ui/PedalControls.ts` : les pédales tactiles.
- `CollectibleSystem` : le système de biscuits existant, réutilisé tel quel.
- Réglages dans `src/config/driving.ts`.

Assets : `python3 tools/process_road.py` (`npm run road`) découpe les planches de `art/source/road/` et produit :

- la route, les bandes de fond, les décors, la bosse et la maison, dans `public/assets/road/` ;
- les 4 poses des méchants, dans `public/assets/characters/villain/` ;
- le manifeste `src/config/generated/road.assets.json`.

La planche des méchants n'a ni animation de coup ni animation de chute. Le jeu utilise donc un repli : éjection en rotation, étoile « POW ! » et particules.
La marche alterne les poses *shout* et *push*. Les méchants ne sont jamais retournés en miroir, pour que leurs pancartes restent lisibles.

Test : `node tests/road3.cjs` (`npm run playtest:road3`, 52 vérifications, dont les pédales en tactile iPhone).
Chromium headless tourne au ralenti ; le test attend donc en temps de jeu.

## Écrans de fin illustrés

`python3 tools/process_ui.py` convertit les illustrations de `art/source/ui/` en `public/assets/backgrounds/` :

- `end_forest` : fin du niveau 1 ;
- `end_trafic` : fin du niveau 2 ;
- `end_road` : fin du niveau 3 ;
- `end_level4` : fin du niveau 4 (et du jeu, pour l'instant).

Un niveau choisit son image avec `story.outroImage`. `story.outroLayout` ({x, y, buttonsY}, en fractions de l'image) indique où placer le bloc de stats et les boutons. L'écran est commun aux niveaux de plateforme et de conduite (`src/ui/EndScreen.ts`).

`story.nextIntroImage` (niveau 3 : `story_level4`, `art/source/ui/story_level4.jpg`) ajoute une page illustrée (`storyPage` dans `src/ui/EndScreen.ts`) entre l'écran de fin et le niveau suivant : « Niveau suivant » ouvre la page, « Continuer » lance le niveau 4.

## Niveau 4 — Le canapé de la discorde (boss : Poupy, la chihuahua)

`src/levels/level4.ts` : combat de boss dans le salon. Un seul écran à caméra fixe, avec un sol plat et des murs invisibles à gauche et à droite. Le canapé est un décor : les personnages passent devant.

**Déroulé**

1. Intro : Poupy est perchée sur le canapé (« Personne ne monte sur MON canapé ! »). Elle saute, Harley répond « Wouf ! », puis la barre « POUPY » apparaît et « COMBAT ! » s'affiche. L'intro se passe avec Espace ou B après une seconde.
2. Combat : Poupy a 6 PV (`BOSS.maxHealth` dans `src/config/boss.ts`) et Harley ses 3 cœurs.
3. Victoire : animation de mort, « Le salon est à nouveau à Harley ! », Harley remonte sur son canapé. Le niveau 4 est validé et un écran de fin illustré (`end_level4`) s'affiche. C'est le dernier niveau du jeu : pas de bouton « Niveau suivant », seulement « Rejouer » et « Menu principal ». Un niveau de boss qui définit `next` remet le bouton.
4. Défaite : « Harley est K.O. ! ». « Réessayer » remet tout à zéro.

**Contrôles** : ceux de Harley, sans nouveau bouton.

- ←/→ (ou les boutons ◀ ▶) pour bouger, Espace (ou SAUT) pour sauter.
- B (ou ABOYER) pour attaquer : l'aboiement existant devient l'attaque.
- Sauter sur la tête de Poupy compte aussi.
- Les coups ne portent que quand elle est vulnérable : essoufflée après une charge, après une morsure, ou pendant qu'elle fanfaronne. Sinon : « Même pas mal ! ».

**IA** (`src/boss/ChihuahuaAI.ts`) : machine à états idle / approach / windup → charge → skid → recovery / biteWindup → bite → biteRecover / taunt / hurt / dead.

- Charge : annoncée environ 1 s à l'avance (accroupie, tremblante, « ! » rouge, grognement). On l'esquive en sautant. Contre un mur : « BONK », elle reste sonnée plus longtemps.
- Morsure : annoncée (« ! » jaune). On l'esquive en reculant.
- Provocation : une ouverture pour Harley.
- À 3 PV, elle devient furieuse : plus rapide, et elle enchaîne deux charges, chacune annoncée.

**Modules**

- `src/scenes/BossScene.ts` (Level4Scene générique) : intro, victoire, défaite.
- `src/boss/BossArena.ts` : le salon et ses limites.
- `src/boss/ChihuahuaBoss.ts` : sprite, animations et retours visuels.
- `src/boss/ChihuahuaAI.ts`.
- `src/boss/BossFightController.ts` : coups, dégâts et collisions.
- `src/ui/BossHealthBar.ts`.
- `src/scenes/BossHUD.ts` : cœurs, barre, aide, pause, panneaux de fin, boutons tactiles. Sur mobile, les boutons Creuser, Flairer et Changer sont masqués, et l'arène s'arrête avant les boutons pour qu'ils ne cachent jamais les personnages.

**Assets** : `python3 tools/process_boss.py` (`npm run boss`) traite `art/source/boss/`.

- `chihuahua_sheet.jpg` : planche de 4 lignes × 6 images, sur un faux damier détouré.
  - Les lignes sont : repos, course, attaque, mort.
  - Les images sont alignées sur le collier, pieds sur une même ligne.
  - Résultat : `public/assets/characters/chihuahua/chihuahua.webp`, en cases de 210×180.
  - Seules les vraies images de la planche sont utilisées. La charge reprend la course en accéléré. L'élan et la morsure sont les images 12-13 et 14-15 de la ligne d'attaque.
- `living_room.jpg` : les retouches suivantes ont été faites.
  - Accoudoir fantôme effacé à gauche.
  - Raccord du papier peint recalé.
  - Taches supprimées.
  - Bande latérale raccordable (`living_room_side.webp`) pour les écrans larges.

**Test** : `node tests/level4.cjs` (`npm run playtest:level4`), 69 vérifications.

- Animations, télégraphe de la charge (≥ 0,6 s), dégâts et esquives de la charge et de la morsure.
- Attaques de Harley, barre de vie, rage, mort, victoire et sauvegarde, défaite et réessai, pause.
- Un combat complet joué par un « bot » avec les vrais contrôles.
- Écran large, et tactile sur iPhone.

