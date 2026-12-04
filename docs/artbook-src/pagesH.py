from lib import *
OK=tag('ok'); ENV=tag('env'); TODO=tag('todo'); CPT=tag('cpt')
opener(10,'Bible technique et assets','Tout ce qui existe, tout ce qui manque, et comment le ranger.','forest_bg.jpg',['Nomenclature des fichiers','Inventaire : personnages et véhicule','Inventaire : environnements','Inventaire : objets','Inventaire : interface, effets, audio','Dépendances techniques'],'50% 70%')
D,A,C,P_='dispo','amel','creer','prov'
INV={
'Personnages, véhicule et illustrations':[
('Harley — 10 bandes (idle, run, jump, fall, landing, hurt, interact, bark, sniff, dig)','Animations du héros chien',D,'dog.sprites.json, animations.ts','Niveaux 1, 2'),
('Harley — mort, faufilement, victoire','Animations manquantes',C,'animations.ts (repli « hurt »)','Niveaux 1, 2'),
('Georges — 8 bandes (idle, run, jump, fall, landing, hurt, interact, death)','Animations du héros humain',D,'human.sprites.json, animations.ts','Niveaux 2, 3 · PNJ au 1'),
('Georges — poussée, accroupi, victoire','Animations manquantes',C,'—','Niveau 2'),
('Manifestant (villain.webp, 4 poses)','Obstacle du niveau 3',A,'road.assets.json','Niveau 3'),
('Manifestant — coup reçu, chute, variantes','Réaction et diversité',C,'EnemyManager.ts (repli code)','Niveau 3'),
('Trafic (trafic.webp)','Objectif du N2, véhicule du N3',D,'process_van.py, VehicleController.ts','Niveaux 2, 3'),
('Écran-titre (title_bg) + logo (title_logo)','Accueil du jeu',D,'process_ui.py','TitleScene'),
('Écrans de fin (end_forest / end_trafic / end_road)','Victoire illustrée',D,'story.outroImage, outroLayout','Fins des niveaux 1, 2, 3'),
('Portraits d’expression / vignettes de dialogue','Dialogues, menus',C,'—','Dialogue du N3 (aujourd’hui texte seul)'),
('Illustration « Georges + Harley » de promotion (icône, vignette)','Communication',C,'—','Page de présentation')],
'Environnements et décors':[
('forest_bg.webp','Fond de forêt à parallaxe',D,'process_forest.py','Niveaux 1, 2'),
('forest_tiles.webp (atlas 13 tuiles)','Terrain en tuiles 64 px',A,'forest.assets.json','Niveaux 1, 2'),
('Props de forêt (78 fichiers .webp)','Arbres, buissons, objets, îlots, rondins',D,'forest.assets.json, DecorDef','Niveaux 1, 2 (52 utilisés)'),
('pit_shade, soft_glow','Ombre des gouffres, rayons de soleil',P_,'ProvisionalTextures.ts','Niveaux 1, 2'),
('Route : bg_mountains, bg_hills, bg_trees, bg_clouds','4 couches de fond',D,'process_road.py, road.assets.json','Niveau 3'),
('Route : road_tile, verge, soil, bump, finish_line','Bitume, bas-côté, relief, départ',D,'RoadManager.ts','Niveau 3'),
('Props de route (28 fichiers)','Sapins, lampadaires, panneaux, boutique…',D,'road3.ts (verge())','Niveau 3'),
('house.webp','Arrivée du niveau 3',D,'road.assets.json','Niveau 3'),
('Thème « meadow » (prairie provisoire)','Niveau de test',P_,'themes.ts','Niveau de test'),
('Rue urbaine (décors, façades, mobilier)','Suite possible (illustration de fin du N3)',C,'—','Niveau 4 ?'),
('Intérieur / jardin de la maison','Lieu de fin',C,'—','À décider'),
('Eau (rivière, cascade) animée','Gouffre, ambiance',C,'—','Niveaux 1, 2')],
'Objets interactifs et collectibles':[
('Biscuit (texture 40×40 générée)','Collectible, symbole du jeu',P_,'ProvisionalTextures.ts','Tous les niveaux, HUD'),
('Pierre runique, porte, bloc de pierre','Aboiement → ouverture',D,'BarkTarget.ts, Gate.ts','Niveaux 1, 2'),
('Pièges à loup (ouvert / fermé)','Danger : −1 cœur',D,'Props.ts (hazard)','Niveaux 1, 2'),
('Champignons-tremplins','Rebond',D,'BouncePad.ts','Niveaux 1, 2'),
('Lanternes','Checkpoints',D,'LevelLoader.ts','Niveaux 1, 2'),
('Rondins / îlots','Plateformes fixes ou mobiles',D,'MovingPlatform.ts','Niveaux 1, 2'),
('Rocher poussable (skin stone_block)','Poussée de Georges',D,'Crate.ts','Niveau 2'),
('Levier (2 skins), dalle à pression','Actionneurs',P_,'Lever.ts, PressurePlate','Niveau 2'),
('Zone de creusement, trou, terrier','Creusement, passage étroit',P_,'DigSpot.ts, narrowPassage','Niveaux 1, 2'),
('Cloche, ronces, drapeau d’arrivée','Éléments du niveau de test',P_,'ProvisionalTextures.ts','Niveau de test'),
('Clés, gemmes, potions, coffre ouvert, échelle, corde','Objets prêts à l’emploi',D,'—','Non utilisés'),
('Panneaux (4 skins)','Tutoriels',D,'Props.ts','Niveaux 1, 2')],
'Interface':[
('Boutons tactiles (gauche, droite, saut, flair, creuser, aboyer, pause)','Contrôles mobiles',D,'process_buttons.py, TouchControls.ts','Plateforme'),
('Bouton « GUEET »','Non utilisé',A,'planche buttons.jpg','—'),
('Pédales GAZ / FREIN / KLAXON','Contrôles mobiles de conduite',P_,'PedalControls.ts','Niveau 3'),
('Pastilles de HUD, cœurs, cadran de vitesse, barre de progression','Informations de jeu',P_,'UIScene.ts, DrivingHUD.ts','Tous les niveaux'),
('Menu pause, carte d’intro, bulles d’indice','Menus et textes',P_,'UIScene.ts','Tous les niveaux'),
('Écran de fin (composant)','Stats + boutons sur illustration',D,'EndScreen.ts','Fins des niveaux'),
('Pixelify Sans','Police du jeu',D,'@fontsource/pixelify-sans','Tout le jeu'),
('Écran d’options, crédits, sélection de niveaux illustrée','Menus secondaires',C,'—','Menu principal')],
'Effets visuels et audio':[
('Étincelles, poussière, ondes, étoile POW','Particules',P_,'génération par code','Plateforme, conduite'),
('Effets dessinés (feuilles, lucioles, brume, eau)','Ambiance',C,'assets/effects (vide)','Niveaux 1, 2'),
('11 effets sonores synthétisés','Retours sonores',D,'Sfx.ts, EngineSound.ts','Plateforme, conduite'),
('Sons de dégât, de changement de personnage','Retours manquants',C,'Sfx.ts','Plateforme'),
('Musiques (titre, forêt, route, fin)','Ambiance musicale',C,'—','Tout le jeu'),
('Ambiances (vent, oiseaux…), pas, voix','Immersion',C,'—','Tout le jeu')]}
def invtable(rows):
    return table(['Ressource','Fonction','État','Dépendances','Utilisation'],[[a,b,st(c),d,e] for a,b,c,d,e in rows],['35%','21%','12%','18%','14%'])
cnt={'dispo':0,'amel':0,'creer':0,'prov':0}
for k,v in INV.items():
    for r in v: cnt[r[2]]+=1
tot=sum(cnt.values())
def seg(c,col,lab): return f'<div style="flex:{cnt[c]};background:{col};color:#fff;text-align:center;padding:2mm 0;font-weight:700;font-size:9pt">{cnt[c]}<div style="font-size:6.2pt;font-weight:400">{lab}</div></div>'
page(f'''<div class="kick">10.1 · Nomenclature</div><h1 style="margin-bottom:3mm">Où ranger quoi, et comment nommer</h1>
<div class="cols" style="grid-template-columns:1fr 1.15fr;gap:8mm"><div><h3>Arborescence actuelle {OK}</h3>
<div class="card" style="font-family:'JetBrains Mono','DejaVu Sans Mono',monospace;font-size:7pt;line-height:1.55;padding:3mm"><b>art/source/</b> planches brutes (JPG, fond vert)<br>&nbsp;&nbsp;dog/ human/ forest/ road/ ui/ vehicles/<br><b>public/assets/</b> assets utilisés par le jeu (WebP)<br>&nbsp;&nbsp;characters/ dog/ human/ villain/<br>&nbsp;&nbsp;props/ forest/ vehicles/<br>&nbsp;&nbsp;tiles/ forest/ · road/ (+ props/) · backgrounds/<br>&nbsp;&nbsp;ui/ · collectibles/ (vide) · objects/ (vide) · effects/ (vide)<br><b>src/config/generated/</b> manifestes (*.json) produits par les outils<br><b>tools/</b> scripts de traitement (Python)<br><b>tests/</b> tests de jeu pilotés au clavier</div>
<h3 style="margin-top:4mm">Règles déjà appliquées {OK}</h3><ul><li>Personnages : <span class="pxlabel">&lt;perso&gt;_&lt;animation&gt;.webp</span> (ex. <span class="pxlabel">dog_bark.webp</span>).</li><li>Props : nom court en minuscules avec « _ » (ex. <span class="pxlabel">mushroom_purple_big</span>).</li><li>Boutons : <span class="pxlabel">btn_&lt;action&gt;.webp</span>.</li><li>Clés de texture dans le code : préfixe de lot (<span class="pxlabel">forest_</span>).</li></ul></div>
<div><h3>Convention proposée pour les futurs fichiers {ENV}</h3>
<p>Un schéma unique, lisible par un nouvel artiste sans lire le code :</p>
<div class="card d" style="font-family:'JetBrains Mono',monospace;font-size:8pt;text-align:center;padding:3mm"><span style="color:#ffd166">&lt;catégorie&gt;</span>_<span style="color:#9ad1ff">&lt;lot&gt;</span>_<span style="color:#7dff9b">&lt;objet&gt;</span>_<span style="color:#ff9bd1">&lt;variante&gt;</span>_<span style="color:#cfc6ea">&lt;état&gt;</span>.webp</div>
{table(['Catégorie','Préfixe','Exemple'],[['Personnage (bande d’animation)','chr','chr_harley_death.webp'],['Ennemi','foe','foe_protester_hit.webp'],['Véhicule','veh','veh_trafic_side.webp'],['Décor','env','env_forest_tree_big_01.webp'],['Tuile','til','til_forest_grass_edge_l.webp'],['Objet interactif','obj','obj_forest_runestone_on.webp'],['Interface','ui','ui_btn_bark.webp'],['Illustration plein écran','art','art_end_level01.webp'],['Effet visuel','fx','fx_dust_land.webp'],['Audio','sfx / mus / amb','sfx_dig.ogg · mus_forest_loop.ogg']],['34%','20%','46%'])}
<div class="note" style="margin-top:3mm"><b>Règles :</b> minuscules, sans accents ni espaces ; <span class="pxlabel">_</span> comme séparateur ; numéro à deux chiffres pour les variantes ; états <span class="pxlabel">on / off / open / closed / hit</span> ; planche source dans <span class="pxlabel">art/source/</span> au même nom. <b>Ne renommer l’existant qu’avec un script de migration</b> (les clés sont citées dans le code et les manifestes).</div></div></div>''')

ks=list(INV.keys())
page(f'''<div class="kick">10.2 · Inventaire</div><div style="display:flex;justify-content:space-between;align-items:baseline"><h1 style="margin-bottom:2mm">Vue d’ensemble</h1><span class="cap">{tot} lignes d’inventaire, regroupées par famille</span></div>
<div style="display:flex;border-radius:2mm;overflow:hidden;margin-bottom:4mm">{seg('dispo','#3f8a1d','disponibles')}{seg('amel','#c28a00','à améliorer')}{seg('prov','#d8731a','provisoires (code)')}{seg('creer','#b42323','à créer')}</div>
<div class="cols c2" style="gap:8mm"><div>{''.join(f'<div style="margin-bottom:3mm"><div style="display:flex;justify-content:space-between;font-size:8pt"><b>{k}</b><span>{sum(1 for r in INV[k] if r[2]=="dispo")} dispo · {sum(1 for r in INV[k] if r[2]=="prov")} prov. · {sum(1 for r in INV[k] if r[2]=="amel")} à améliorer · {sum(1 for r in INV[k] if r[2]=="creer")} à créer</span></div><div style="display:flex;height:4mm;border-radius:1mm;overflow:hidden">'+''.join(f'<i style="flex:{sum(1 for r in INV[k] if r[2]==s)};background:{c}"></i>' for s,c in [("dispo","#3f8a1d"),("amel","#c28a00"),("prov","#d8731a"),("creer","#b42323")])+'</div></div>' for k in ks)}</div>
<div><h3>Lecture</h3><ul><li>Le <b>cœur visuel</b> (personnages, forêt, route, illustrations) est <b>complet pour trois niveaux</b>.</li><li>La <b>couche objets / interface</b> repose encore beaucoup sur des formes dessinées par le code : elle fonctionne, mais n’a pas l’identité artistique du reste.</li><li>L’<b>audio</b> est le plus gros chantier : sons synthétiques seulement, aucune musique.</li><li>Les manques d’<b>animation</b> sont ciblés (mort de Harley, réactions des manifestants, poussée).</li></ul>
<div class="note v"><b>Comptage indicatif :</b> chaque ligne regroupe parfois plusieurs fichiers (ex. 78 props de forêt = 1 ligne).</div></div></div>''',key='inv')
for k in ks:
    page(f'''<div class="kick">10.3 · Inventaire détaillé</div><h1 style="margin-bottom:3mm">{k}</h1>{invtable(INV[k])}''')

page(f'''<div class="kick">10.4 · Chaîne technique</div><h1 style="margin-bottom:3mm">Outils, dépendances, validation</h1>
<div class="cols" style="grid-template-columns:1fr 1fr;gap:8mm"><div>
{table(['Outil','Entrée → sortie'],[['npm run sprites','art/source/dog|human → bandes WebP + manifeste'],['npm run decor','forest/*.jpg → props, tuiles, fond, pièges'],['npm run road','road/*.jpg → route, fonds, props, maison, manifestants'],['tools/process_van.py','vehicles/trafic.jpg → trafic.webp'],['tools/process_ui.py','ui/*.jpg → logo, titre, écrans de fin'],['tools/process_buttons.py','ui/buttons.jpg → btn_*.webp'],['tools/preview_sprites.py','planche de contrôle d’un personnage']],['34%','66%'])}
<div class="note" style="margin-top:3mm">Python 3 + Pillow, numpy, scipy pour les traitements ; Node + Vite pour le jeu.</div></div>
<div><h3>Pile technique {OK}</h3><ul><li>Phaser 3.90, TypeScript, Vite ; Arcade Physics.</li><li>Niveaux = données pures (<span class="pxlabel">LevelDefinition</span>), compatibles objets Tiled ; ajout d’un niveau = un fichier + l’enregistrer dans <span class="pxlabel">levels/index.ts</span>.</li><li>Sons : WebAudio, remplaçables par <span class="pxlabel">sfx_&lt;nom&gt;</span>.</li><li>Sauvegarde : <span class="pxlabel">localStorage</span> (clé gh_progress_v1).</li></ul>
<h3>Validation existante {OK}</h3><ul><li>Test de jeu en navigateur : 57 vérifications (niveau de test), 23 (niveau 1), 44 (niveau 2), 52 (niveau 3).</li><li>Rendu vérifié en 1280×720 et en émulation tactile 844×390.</li><li><b>Non coché :</b> test sur vrai téléphone (tactile multi-doigts) {tag('todo','À TESTER')}.</li></ul></div></div>''')

# ================ CH 11
opener(11,'Vision globale et évolutions','Ce qu’on veut ressentir à la fin, ce qu’il faut faire d’abord, ce qu’on peut rêver ensuite.','end_trafic.jpg',['Expérience finale','Éléments prioritaires','Améliorations et contenus','Points d’attention','Vision à long terme'],'50% 30%')
page(f'''<div class="kick">11.1 · Vision</div><h1 style="margin-bottom:3mm">L’expérience finale et la cohérence de l’ensemble</h1>
<div class="cols" style="grid-template-columns:1.1fr 1fr;gap:8mm"><div><p class="lead">Un joueur qui lance le jeu doit, en dix minutes, se sentir attaché à un duo, avoir résolu trois énigmes avec ses deux héros, éclaté de rire en éjectant un manifestant, et arriver devant la maison avec un sourire.</p>
<h4>Ce qui est déjà cohérent {OK}</h4><ul><li>Un seul style graphique pour les personnages, décors, objets, interface et illustrations de fin.</li><li>Un fil narratif simple et continu : se perdre → se retrouver → rentrer.</li><li>Un apprentissage progressif et lisible (panneaux, indices, halos).</li><li>Un ton constant : tendre et cartoon.</li></ul>
<h4>Ce qui risque de se fissurer {ENV}</h4><ul><li><b>Audio synthétique</b> face à un visuel très travaillé.</li><li><b>Objets provisoires</b> (biscuit, cœurs, levier) moins riches que le reste.</li><li><b>Niveau 3</b> : un mode de jeu très différent, sans musique ni variété d’ennemis.</li><li><b>Contenu à portée réelle</b> (pancartes, logo) en tension avec le ton « tous publics ».</li></ul></div>
<div class="frame">{img('title_bg.jpg',style='width:100%;height:96mm;object-fit:cover;object-position:60% 50%')}</div></div>''')

page(f'''<div class="kick">11.2 · Priorités</div><h1 style="margin-bottom:3mm">Éléments prioritaires {ENV}</h1>
<p>Proposition de classement par le directeur artistique, fondée sur l’écart entre la qualité visuelle atteinte et les manques relevés. <b>À valider par l’auteur.</b></p>
{table(['#','Chantier','Pourquoi','Chapitre','Effort'],[
['P1','Trancher les points d’attention (pancartes, logo, public cible)','Conditionne la publication et les assets à refaire.','11.4','Faible'],
['P1','Musiques et ambiances (titre, forêt, route, fins)','Plus grand écart du ressenti : le visuel est abouti, le son ne l’est pas.','9','Élevé'],
['P1','Remplacer les objets provisoires (biscuit, cœurs, levier, dalle, terrier)','Le biscuit est le symbole du jeu et le premier objet vu.','10','Moyen'],
['P2','Animations : mort de Harley, réactions des manifestants, poussée de Georges','Comblent les replis du code.','7','Moyen'],
['P2','Sons de dégât, de changement de personnage, d’interface','Retours manquants.','9','Faible'],
['P2','Définir le niveau 4 (lieu, objectif, mécanique)','Le niveau 3 débloque déjà « level4 ».','5','Élevé'],
['P2','Test sur vrai téléphone, réglages tactiles','Case non cochée au README.','6','Faible'],
['P3','Écran d’options (volumes, contrôles), crédits','Confort et professionnalisation.','8','Moyen'],
['P3','Variantes de manifestants, nouveaux types d’obstacles','Diversité du niveau 3.','3, 7','Moyen'],
['P3','Portraits d’expression, dialogues illustrés','Renforcent la personnalité des héros.','3','Moyen']],['5%','35%','35%','12%','13%'])}''')

page(f'''<div class="kick">11.3 · Pistes</div><h1 style="margin-bottom:3mm">Améliorations et contenus possibles</h1>
<div class="note r"><b>Rien de cette page n’est décidé.</b> Chaque piste s’appuie sur un indice existant dans le projet (asset présent, mécanique prête) mais reste une proposition.</div>
<div class="cols c3" style="gap:5mm"><div class="card"><h3>Gameplay {ENV}</h3><ul><li>Objets déjà dessinés : <b>clés + portes</b>, <b>échelles et cordes</b>, <b>potions, gemmes</b> (assets présents, non utilisés).</li><li>Nouvelle capacité pour Harley ou Georges (l’abilité « squeeze » existe déjà).</li><li>Pièges et plantes carnivores (assets <span class="pxlabel">plant_biter</span> déjà là).</li><li>Défis chronométrés ou médailles de biscuits.</li></ul></div>
<div class="card"><h3>Univers {ENV}</h3><ul><li>Biomes nouveaux : rue urbaine (indice : fin du N3), village, rivière.</li><li>Intérieur de la maison, jour/nuit.</li><li>PNJ secondaires : voisins, animaux de la forêt.</li><li>Histoire des manifestants : motivation, chef.</li></ul></div>
<div class="card"><h3>Technique et production {ENV}</h3><ul><li>Éditeur de niveaux (format compatible Tiled déjà prévu).</li><li>Version installable (PWA) pour mobile.</li><li>Mode deux joueurs local (un héros chacun).</li><li>Localisation (français → autres langues).</li></ul></div></div>
<div class="stage light" style="height:50mm;margin-top:5mm;gap:4mm;padding:4mm">{''.join(img('p_'+n+'.png',style='height:36mm',cls='pix') for n in ['key_gold','ladder','potion_green','plant_biter','chest_gold','gem_blue','door_wood'])}</div><p class="cap">Assets déjà présents dans le dossier, prêts à être utilisés pour de nouveaux défis (clé, échelle, potion, plante carnivore, coffre d’or, gemme, porte).</p>''')

page(f'''<div class="kick">11.4 · Points d’attention</div><h1 style="margin-bottom:3mm">À trancher avant d’aller plus loin</h1>
{table(['Sujet','Constat','Décision à prendre','Réf.'],[
['Pancartes à contenu politique','Les manifestants portent « POUR UNE SIXIÈME RÉPUBLIQUE LFI », « À BAS L’OPPRESSION » ; ils sont les adversaires à renverser.','Conserver tel quel, neutraliser ou remplacer par des slogans fictifs. Impact : publication, classification d’âge, neutralité du ton.','p. §villains§'],
['Marque musicale','Une pancarte et un sac portent « RAMONES ».','Idem : remplacer par un nom fictif.','p. §villains§'],
['Logo constructeur','L’illustration de fin du niveau 2 montre un losange de constructeur automobile sur la calandre ; le sprite du van porte un logo bleu-blanc-rouge.','Neutraliser l’image ou valider les droits.','p. §villains§'],
['Nom « Trafic »','Nom d’un modèle de fourgon réel, employé dans les textes (« Retrouver le Trafic »).','Garder (usage descriptif) ou renommer.','p. §n2§'],
['Public cible','Non documenté.','Définir pour guider ton, difficulté et classification.','p. §identite§'],
['Références artistiques','Aucune citée.','Nommer 3 à 5 références.','1.3'],
['Niveau 4','Débloqué par le code, jamais créé.','Décider du lieu et de la suite narrative.','5.4'],
['Polices','Pixelify Sans (licence ouverte) ; ce livre utilise Fraunces et Inter (licence ouverte).','Rien à faire ; conserver les licences avec le projet.','8.5'],
['Test mobile','Case « vrai téléphone » non cochée.','Tester multi-touches et plein écran.','6.1']],['18%','37%','33%','12%'])}''',key='points')

page(f'''<div class="kick">11.5 · Long terme</div><h1 style="margin-bottom:3mm">Une feuille de route possible {CPT}</h1>
<div class="note v"><b>Schéma proposé, non validé.</b> Il ordonne les chantiers listés plus haut ; les dates ne sont pas fixées.</div>
<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:4mm;margin-top:3mm">
<div class="card" style="border-top:1.2mm solid #3f8a1d"><div class="pxlabel" style="color:#3f8a1d">ÉTAPE 1</div><h3>Consolider le prototype</h3><ul style="font-size:8pt"><li>Points d’attention tranchés</li><li>Test mobile</li><li>Objets provisoires remplacés</li><li>Sons manquants</li></ul></div>
<div class="card" style="border-top:1.2mm solid #c28a00"><div class="pxlabel" style="color:#c28a00">ÉTAPE 2</div><h3>Donner du son et de la vie</h3><ul style="font-size:8pt"><li>Musiques et ambiances</li><li>Animations manquantes</li><li>Écran d’options, crédits</li><li>Effets dessinés</li></ul></div>
<div class="card" style="border-top:1.2mm solid #d8731a"><div class="pxlabel" style="color:#d8731a">ÉTAPE 3</div><h3>Élargir le monde</h3><ul style="font-size:8pt"><li>Niveau 4 et suivants</li><li>Nouveaux biomes</li><li>Clés, échelles, potions</li><li>Nouveaux obstacles</li></ul></div>
<div class="card" style="border-top:1.2mm solid #b42323"><div class="pxlabel" style="color:#b42323">ÉTAPE 4</div><h3>Publier</h3><ul style="font-size:8pt"><li>Public cible et classification</li><li>Page de présentation, vignettes</li><li>Installation mobile</li><li>Localisation</li></ul></div></div>
<h3 style="margin:5mm 0 2mm">Ce que doit retenir un nouvel arrivant</h3>
<div class="cols c3" style="gap:5mm"><div class="card g"><b>Pour un artiste</b><p style="margin:1mm 0 0">Lire 2.5 (cohérence) et 10 (inventaire) ; partir des planches vertes de <span class="pxlabel">art/source</span> ; respecter les cellules existantes.</p></div><div class="card g"><b>Pour un game designer</b><p style="margin:1mm 0 0">Lire 5 et 6 ; ajouter un niveau = écrire une donnée ; garder le principe « un panneau, un halo, une réussite ».</p></div><div class="card g"><b>Pour un développeur</b><p style="margin:1mm 0 0">Lire 10.4 ; réglages dans <span class="pxlabel">src/config/</span> ; niveaux dans <span class="pxlabel">src/levels/</span> ; tests dans <span class="pxlabel">tests/</span>.</p></div></div>''')

page(f'''<div class="fullbleed" style="background-image:url(img/end_forest_clean.jpg);background-position:50% 60%"></div><div class="shade" style="background:linear-gradient(180deg,rgba(26,20,40,.88),rgba(26,20,40,.55) 60%,rgba(26,20,40,.85))"></div>
<div style="position:absolute;left:0;right:0;top:55mm;text-align:center;color:#fff"><div class="pxlabel" style="font-size:11pt;color:var(--gold);letter-spacing:.42em">FIN DU DOCUMENT</div><div style="margin:8mm auto 0;width:110mm">{img('logo.png',style='width:110mm')}</div>
<div style="font-family:Fraunces;font-size:12pt;margin-top:10mm">« Harley a retrouvé son papa ! »</div>
<div style="font-size:7.5pt;color:#cfc6ea;margin-top:14mm;letter-spacing:.1em;line-height:1.8">GAME ARTBOOK — GEORGES &amp; HARLEY ADVENTURES<br>État du prototype · 4 décembre 2026 · v1.0<br>Polices : Fraunces, Inter, Pixelify Sans (licences ouvertes, intégrées au PDF)</div></div>''',hd=False,raw=True,dark=True)
