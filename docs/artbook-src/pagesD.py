from lib import *
OK=tag('ok'); ENV=tag('env'); TODO=tag('todo'); CPT=tag('cpt')
opener(4,'Environnements et décors','La forêt crépusculaire, la route de campagne, la maison : trois lieux, trois lumières.','forest_bg.jpg',['Forêt enchantée','Terrain et plateformes','Catalogue des décors','Objets interactifs','Route de campagne','Maison et abords'],'50% 50%')

page(f'''<div class="kick">4.1 · Environnement</div><div style="display:flex;justify-content:space-between;align-items:baseline"><h1>Forêt enchantée au crépuscule</h1><span>{OK} <span class="cap">Niveaux 1 et 2</span></span></div>
<div class="cols" style="grid-template-columns:1.15fr 1fr;gap:8mm;margin-top:3mm"><div>
<div class="frame">{img('forest_bg.jpg',style='width:100%;height:78mm;object-fit:cover')}</div><p class="cap">Fond de la forêt (1920×1072 px) — défilement parallaxe lent derrière le terrain.</p>
<div class="cols c2" style="gap:3mm;margin-top:2mm"><div class="frame">{img('c_f1_3.jpg',style='width:100%;height:36mm;object-fit:cover')}</div><div class="frame">{img('c_f2_4.jpg',style='width:100%;height:36mm;object-fit:cover')}</div></div>
<p class="cap">Captures du jeu : le terrier du niveau 1 ; le terrier et le rocher du niveau 2.</p></div>
<div>{table(['Rubrique','Description'],[
['Description','Une forêt ancienne, mousseuse et un peu magique, traversée d’une rivière, avec des ruines de pierre et un pont à l’horizon.'],
['Ambiance','Crépuscule : ciel violet qui vire à l’orange à l’horizon, lucioles, champignons lumineux. À la sortie (niveau 2), des rayons de soleil percent le feuillage.'],
['Architecture','Terrain en tuiles de 64 px ; falaises de terre ; îlots flottants, rondins et champignons comme plateformes ; ruines (statue de mousse, pierres), portes de bois et de pierre.'],
['Éléments de décor','Arbres (gros, fruitier, pourpre, petit), buissons, souches, rochers moussus, clôtures, fleurs, herbes, lianes pendantes, racines.'],
['Premier plan','Touffes d’herbe et plantes devant les personnages.'],
['Arrière-plan','Fond peint → arbres lointains teintés bleu-gris → arbres proches → terrain → buissons et rochers.'],
['Éclairage','Soleil bas côté horizon, fond volontairement assombri ; halos or et cyan sur les objets interactifs ; gouffres noyés dans une ombre.'],
['Effets visuels','Étincelles des biscuits, poussière du creusement, onde d’aboiement, rayons additifs (N2).'],
['Contraintes de gameplay','Sol à y = 896 px ; un plateforme ne doit pas gêner la lecture des personnages ; les points d’interaction doivent rester visibles sur le fond sombre ; hauteur de saut 128–140 px.']],['24%','76%'])}</div></div>''',key='foret')

page(f'''<div class="kick">4.2 · Terrain et plateformes</div><h1 style="margin-bottom:3mm">Planche de terrain de la forêt</h1>
<div class="cols" style="grid-template-columns:1.2fr 1fr;gap:7mm">
<div><div class="frame">{img('src_forest_platforms.jpg',style='width:100%')}</div><p class="cap">Planche source (art/source/forest/platforms.jpg) : grille de terrain 8×3 + îlots, rondins, champignons-plateformes, herbes, lianes. Le fond vert est détouré par l’outil <span class="pxlabel">process_forest.py</span>.</p></div>
<div><h3>Atlas de tuiles généré (13 tuiles de 128 px)</h3>
<div class="stage" style="padding:3mm">{img('forest_tiles.png',style='width:100%',cls='pix')}</div>
<p class="cap">Herbe, terre, terre profonde, bords gauche/droit, variantes — affichées en 64 px dans le jeu.</p>
{table(['Type de plateforme','Usage','Statut'],[['Sol / falaise','Collision pleine, 64 px',OK],['Îlot flottant (island_*)','Traversable par-dessous (one-way)',OK],['Rondin (log_*)','Plateforme, ou mobile (dérive)',OK],['Champignon (mushroom_*)','Tremplin rebondissant',OK],['Roche','Mur (niveau de test)',tag('env','ÉBAUCHE')]],['40%','45%','15%'])}
<div class="note" style="margin-top:3mm"><b>À créer :</b> tuiles d’angle intérieur / extérieur, pente douce, eau (une rivière est dessinée dans le fond mais le gouffre est noir), variantes de sol pour d’autres biomes.</div></div></div>''')

# props specimen board
names=['tree_big','tree_fruit','tree_purple','tree_small','statue','runestone','door_arch','door_wood','stone_block','lantern_green','lantern_post','signpost','sign_moss','sign_warning','trap_open','trap_closed','mushroom_purple_big','mushroom_teal','mushroom_red','mushroom_flat','mushrooms_purple','mushrooms_brown','stump','stump_hollow','stump_moss','rocks1','rocks2','rocks_moss1','bush','bush_round','fence1','fence2','fence_small','flowers','flower_pink','plant_leaves','grass_tuft','vines1','vines2','vines4','roots_strip','chest','island_wide','island_s1','island_vines','log_long1','log_moss1','log_vine1']
page(f'''<div class="kick">4.3 · Catalogue</div><div style="display:flex;justify-content:space-between;align-items:baseline"><h1 style="margin-bottom:3mm">Décors de forêt utilisés dans les niveaux</h1><span class="cap">Images réelles · {len(names)} des 78 · nom de fichier = identifiant dans le code</span></div>
<div style="display:grid;grid-template-columns:repeat(12,1fr);gap:1.6mm">{''.join(spec('p_'+n+'.png',n) for n in names)}</div>
<div class="note" style="margin-top:3mm">Convention de nom : <span class="pxlabel">public/assets/props/forest/&lt;identifiant&gt;.webp</span>, référencé dans les niveaux par <span class="pxlabel">forest_&lt;identifiant&gt;</span>. Tailles et « ligne de marche » de chaque objet : <span class="pxlabel">src/config/generated/forest.assets.json</span>.</div>''',key='props')

unused=['plant_biter','plant_biter_red','chest_open','chest_gold','key_gold','gem_blue','potion_green','ladder','rope','mushroom_spiky_red','mushroom_spiky_purple','mushroom_pink','branch_glow','branch_flower','log_mossy_big','log_vine2','vine_flower','roots_tangle']
page(f'''<div class="kick">4.4 · Objets interactifs</div><h1 style="margin-bottom:3mm">Ce qui s’utilise, s’évite ou s’éveille</h1>
<div class="cols" style="grid-template-columns:1.6fr 1fr;gap:7mm"><div class="tight">
{table(['Objet','Aspect','Fonction','État'],[
['Pierre runique','<img src="img/p_runestone.png" style="height:8.5mm">','Réagit à l’aboiement de Harley dans un rayon ≈ 200–230 px ; ouvre une porte ou lève un bloc.',st('dispo')],
['Porte / bloc de pierre','<img src="img/p_door_arch.png" style="height:8.5mm"> <img src="img/p_stone_block.png" style="height:8.5mm">','Obstacle ouvert par la pierre runique, le levier ou la dalle.',st('dispo')],
['Piège à loup','<img src="img/p_trap_open.png" style="height:5.5mm"> <img src="img/p_trap_closed.png" style="height:5.5mm">','Danger : −1 cœur ; se referme au contact.',st('dispo')],
['Champignon-tremplin','<img src="img/p_mushroom_purple_big.png" style="height:8.5mm"> <img src="img/p_mushroom_teal.png" style="height:8.5mm">','Fait rebondir très haut (hauteurs 420–470 px).',st('dispo')],
['Lanterne','<img src="img/p_lantern_green.png" style="height:8.5mm"> <img src="img/p_lantern_post.png" style="height:8.5mm">','Checkpoint (le personnage y réapparaît).',st('dispo')],
['Panneaux','<img src="img/p_signpost.png" style="height:8.5mm"> <img src="img/p_sign_moss.png" style="height:8.5mm"> <img src="img/p_sign_warning.png" style="height:8.5mm">','Tutoriels et avertissements.',st('dispo')],
['Rondin / îlot mobile','<img src="img/p_log_long1.png" style="height:6.5mm">','Plateforme qui dérive d’un point à l’autre (gouffre).',st('dispo')],
['Rocher à pousser','<img src="img/p_stone_block.png" style="height:8.5mm">','Georges le pousse pour atteindre un rebord.',st('dispo')],
['Levier, dalle à pression','dessinés par le code','Georges actionne le levier ; la dalle exige son poids.',st('prov')],
['Biscuit, zone de creusement, terrier','dessinés par le code','Collectible, terre à creuser, passage trop étroit pour Georges.',st('prov')]],['17%','25%','43%','15%'])}</div>
<div><h3>Disponibles mais non placés</h3><p class="cap" style="margin-bottom:2mm">Images présentes dans le dossier, non référencées par un niveau.</p>
<div style="display:grid;grid-template-columns:repeat(6,1fr);gap:1.5mm">{''.join(spec('p_'+n+'.png',n) for n in unused)}</div>
<div class="note" style="margin-top:3mm"><b>Histoire d’une décision :</b> les plantes carnivores (<span class="pxlabel">plant_biter</span>) ont été <u>remplacées par les pièges à loup</u> (commit « Wolf traps replace the carnivorous plants »). Clés, coffre ouvert, gemmes, potions, échelle et corde sont prêts pour de futurs niveaux {ENV}.</div></div></div>''')

page(f'''<div class="kick">4.5 · Environnement</div><div style="display:flex;justify-content:space-between;align-items:baseline"><h1>Route de campagne</h1><span>{OK} <span class="cap">Niveau 3</span></span></div>
<div class="cols" style="grid-template-columns:1.15fr 1fr;gap:8mm;margin-top:3mm"><div>
<div class="frame">{img('r3_1.jpg',style='width:100%;height:74mm;object-fit:cover')}</div><p class="cap">Capture : le Trafic arrive sur le premier manifestant (« Dégage la route ! »).</p>
<div class="frame" style="margin-top:3mm;background:#6fb7d3"><div style="position:relative;height:30mm;overflow:hidden">{img('bg_mountains.png',style='position:absolute;left:0;top:0;height:30mm;width:auto')}{img('bg_hills.png',style='position:absolute;left:0;bottom:0;height:20mm;width:auto;opacity:.95')}</div></div>
<p class="cap">Fonds à parallaxe : montagnes, collines, arbres, nuages (4 couches dans <span class="pxlabel">public/assets/road/</span>).</p></div>
<div>{table(['Rubrique','Description'],[
['Description','Route départementale à deux voies, lignes jaunes, bas-côté de terre, collines et sapins, une boutique et des panneaux sur le chemin.'],
['Ambiance','Plein jour, ciel bleu, nuages. Franche, rythmée par la vitesse ; contraste avec la forêt sombre.'],
['Architecture','Route à défilement horizontal de 19 800 px ; relief en bosses (3 tremplins) ; ligne de départ et ligne d’arrivée en damier.'],
['Décors','28 images : sapins, buissons, rochers, lampadaires, glissières, clôtures, panneaux (flèche, danger, 60 km/h), boutique. Placement semi-aléatoire reproductible (graine 7).'],
['Éclairage','Lumière du jour uniforme, pas d’ombres portées complexes.'],
['Effets','Poussière de roues, étincelles, étoile « POW ! », flash blanc du radar.'],
['Contraintes','Lisibilité à grande vitesse : les manifestants se détachent sur le bitume ; décors du bas-côté volontairement plus bas que le van.']],['22%','78%'])}
<div class="cols c4" style="gap:1.5mm;margin-top:3mm">{spec('r_lamp.png','lamp','pix')}{spec('r_shop.png','shop','pix')}{spec('r_sign_speed.png','sign_speed','pix')}{spec('r_pines_sign.png','pines_sign','pix')}</div></div></div>''',key='route')

page(f'''<div class="kick">4.6 · Environnement</div><div style="display:flex;justify-content:space-between;align-items:baseline"><h1>La maison et ses abords</h1><span>{tag('env','PARTIEL')}</span></div>
<div class="cols" style="grid-template-columns:1fr 1.25fr;gap:8mm;margin-top:3mm"><div>
<div class="stage light" style="height:70mm;background:linear-gradient(#a9d9ec,#cfe9d4)">{img('house.png',style='height:60mm',cls='pix')}</div><p class="cap">Maison — sprite du jeu, plantée en bout de route (x = 19 150 px) ; le Trafic s’arrête devant en pilote automatique (x = 18 860).</p>
{table(['Rubrique','Description'],[['Architecture','Maison de brique à toit rouge, pignon en bois, cheminée qui fume, porte et fenêtres éclairées, petite plante sur le perron.'],['Palette','Toit #733B37 · brique #9B5A40 · bois #F8C77D'],['Ce qui manque','Intérieur, jardin, voisinage, extérieur de jour / de nuit : <b>aucun</b> {todo}'.replace('{todo}',TODO)]],['22%','78%'])}</div>
<div><div class="frame">{img('end_road.jpg',style='width:100%;height:84mm;object-fit:cover')}</div><p class="cap">Illustration de fin du niveau 3 : une rue urbaine au crépuscule — vitrines brisées, pneus, pancartes. Aucune planche de décor ne correspond encore à cet environnement.</p>
<div class="note v"><b>À concevoir :</b> le lieu de l’arrivée. L’illustration de fin montre un décor de <i>rue</i> (lampadaire, façades, vitrines) différent de la route de campagne du niveau 3 : à clarifier avant de produire un éventuel niveau 4 (« level4 », débloqué mais non créé).</div></div></div>''')
