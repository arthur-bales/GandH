# Sources du Game Artbook

Le PDF `../GAME_ARTBOOK_Georges-Harley-Adventures.pdf` est généré en HTML puis imprimé par Chromium (polices intégrées).

- `prep.py` : prépare les images (agrandissements, découpes de frames, nuanciers) depuis `public/assets` et `art/source`.
- `pages*.py` : le contenu, chapitre par chapitre ; `lib.py` : mise en page et cartes de niveaux ; `go.py` + `render.js` : assemblage et export PDF.
- `levels.json` : données des niveaux exportées du jeu ; `captures/` : captures réelles du prototype.
- Polices : `@fontsource/fraunces`, `inter`, `pixelify-sans` (npm).
