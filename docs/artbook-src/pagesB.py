from lib import *
P=json.load(open('palettes.json'))
opener(2,'Univers et direction artistique','Le merveilleux d’une forêt de conte rencontre le quotidien d’une route de campagne.','title_bg.jpg',['Univers et ambiance','Style graphique','Palette','Personnages, décors, objets, effets','Règles de cohérence','Fiche de reproduction'],'60% 60%')
page(f'''<div class="kick">2.1 · Univers</div><h1 style="margin-bottom:4mm">Un conte de forêt, un retour à la maison</h1>
<div class="cols" style="grid-template-columns:1fr 1.15fr;gap:9mm">
<div><p class="lead">Le jeu mélange deux registres : un <b>merveilleux discret</b> (forêt crépusculaire, runes qui s’éveillent à un aboiement, champignons lumineux) et un <b>quotidien contemporain</b> (un Trafic blanc, une route départementale, des manifestants avec pancartes).</p>
<h4 style="margin-top:3mm">Ambiance générale {tag('ok')}</h4>
<ul><li><b>Forêt (niv. 1–2)</b> : coucher de soleil violet-orangé, feuillages sombres, lucioles, ruines et pont de pierre à l’horizon. Intime, un peu mystérieuse mais jamais effrayante.</li><li><b>Route (niv. 3)</b> : plein jour, ciel bleu, collines et sapins. Vive, ouverte, rythmée par la vitesse.</li><li><b>Maison</b> : brique chaude, cheminée qui fume — la récompense du voyage.</li></ul>
<h4 style="margin-top:3mm">Fil narratif tel qu’il existe</h4>
{table(['Étape','Où','Preuve dans le prototype'],[['Harley se perd','Forêt (N1)','Intro : « Harley s’est perdu dans la forêt… »'],['Retrouvailles','Fin N1','« Harley a retrouvé son papa ! »'],['Retrouver le van','Forêt (N2)','« On doit retrouver le Trafic. »'],['Le retour','Route (N3)','Dialogue : « Bon, cette fois, on rentre à la maison. » — « Wouf ! »'],['Arrivée','Maison','« Georges et Harley sont bien rentrés. »']],['22%','18%','60%'])}
<div class="note v" style="margin-top:3mm"><b>À concevoir :</b> le lieu, l’époque exacts, le « pourquoi » des manifestants, ce qui suit l’arrivée (« level4 »).</div></div>
<div><div class="frame">{img('forest_bg.jpg',style='width:100%;height:60mm;object-fit:cover')}</div><p class="cap">Fond de la forêt — art/source/forest/background.jpg</p>
<div class="cols c2" style="gap:3mm;margin-top:2mm"><div><div class="frame">{img('end_road.jpg',style='width:100%;height:38mm;object-fit:cover')}</div><p class="cap">Fin du niveau 3 : la rue</p></div><div><div class="frame">{img('d_house.jpg' if False else 'end_trafic.jpg',style='width:100%;height:38mm;object-fit:cover')}</div><p class="cap">Fin du niveau 2 : le Trafic</p></div></div></div></div>''',key='univers')

OK=tag('ok'); ENV=tag('env'); TODO=tag('todo')
page(f'''<div class="kick">2.2 · Style graphique</div><h1 style="margin-bottom:4mm">Pixel art détaillé, contours sombres, lumière chaude</h1>
<div class="cols" style="grid-template-columns:1.05fr 1fr;gap:9mm"><div>
<p class="lead" style="font-size:11.5pt">Tout le jeu — personnages, décors, interface, écrans de fin — partage une même grammaire : du pixel art « haute définition » à contour foncé, ombré en deux ou trois tons, sur des couleurs saturées éclairées par un soleil bas.</p>
{table(['Caractéristique','Règle observée','Statut'],[
['Contour','Trait sombre (violet-noir) continu autour de chaque forme ; halo coloré en plus sur les objets interactifs',OK],
['Ombrage','Aplat + 1 ou 2 tons d’ombre, reflets en pixels clairs ; pas de dégradé lisse sur les sprites',OK],
['Densité','Planches dessinées en grand puis ramenées à une densité commune (décors de forêt ×0,5 ; cellules de 264×228 px pour Harley, 272×296 px pour Georges)',OK],
['Fonds','Illustrations pixel art plein écran 1920×1072 à parallaxe lente (forêt) ; ciel, montagnes, collines, arbres sur 4 couches (route)',OK],
['Lumière','Soleil bas à l’horizon (forêt) ; halos jaunes/cyan sur l’interactif ; fond assombri pour détacher les personnages',OK],
['Ton','Cartoon : étoile « POW ! », « BOING », rotation à l’éjection, jamais de sang',OK],
['Typographie','Pixelify Sans pour tout le jeu ; logo en lettres peintes (damier rouge « Georges », bois « Harley »)',OK]],['16%','68%','16%'])}</div>
<div><div class="cols c2" style="gap:3mm"><div class="stage" style="height:62mm">{img('human_idle_f0.png',style='height:56mm',cls='pix')}</div><div class="stage" style="height:62mm">{img('dog_idle_f0.png',style='height:36mm',cls='pix')}</div></div>
<p class="cap">Sprites : Georges (272×296 px) et Harley (264×228 px) par cellule, ici ×2.</p>
<div class="cols c3" style="gap:2.5mm;margin-top:2mm"><div class="stage" style="height:34mm">{img('p_runestone.png',style='height:27mm',cls='pix')}</div><div class="stage" style="height:34mm">{img('p_mushroom_purple_big.png',style='height:29mm',cls='pix')}</div><div class="stage" style="height:34mm">{img('p_lantern_green.png',style='height:29mm',cls='pix')}</div></div>
<p class="cap">Objets de forêt : même contour, mêmes tons que les personnages.</p>
<div class="stage" style="height:38mm;margin-top:2mm">{img('trafic.png',style='height:30mm',cls='pix')}{img('house.png',style='height:32mm',cls='pix')}</div>
<p class="cap">Le Trafic (640×303 px) et la maison (route de campagne).</p></div></div>''',key='style')

# ---- palettes
def pick(key,names):
    cols=[c for _,c in P[key]]
    return [(c,n) for c,n in zip(cols,names)]
page(f'''<div class="kick">2.3 · Palette</div><h1 style="margin-bottom:3mm">Nuanciers — personnages et véhicule</h1>
<p>Couleurs <b>échantillonnées directement dans les sprites</b> du jeu (quantification des pixels opaques) puis nommées. Ce sont les valeurs de référence pour redessiner une pose ou un nouveau personnage.</p>
<div class="cols" style="grid-template-columns:1fr 1fr 1fr;gap:7mm">
<div><h3>Georges</h3><div class="stage" style="height:50mm;margin-bottom:3mm">{img('human_idle_f0.png',style='height:44mm',cls='pix')}</div>
{swrow([('#ffb988','Peau'),('#bd8d76','Peau ombrée'),('#c51b1f','Chemise · rouge'),('#5c1120','Chemise · carreau sombre'),('#5b879c','Jean clair'),('#395874','Jean'),('#1e1320','Lunettes, bottes'),('#725856','Ombre portée')],4)}</div>
<div><h3>Harley</h3><div class="stage" style="height:50mm;margin-bottom:3mm">{img('dog_idle_f0.png',style='height:32mm',cls='pix')}</div>
{swrow([('#f0b56a','Poil clair'),('#da9854','Poil doré'),('#9c623e','Poil brun'),('#693e30','Poil ombré'),('#4c5469','Dos gris-bleu'),('#161626','Contour'),('#a77c58','Museau')],4)}</div>
<div><h3>Manifestants</h3><div class="stage" style="height:50mm;margin-bottom:3mm">{img('villain_sign_tall.png',style='height:46mm',cls='pix')}</div>
{swrow([('#669e52','Crête verte'),('#f2a577','Peau'),('#946155','Peau ombrée'),('#2f2c38','Veste cuir'),('#535e56','Jean usé'),('#0d0a1c','Contour'),('#e1c6ae','Carton pancarte')],4)}</div></div>
<div class="cols" style="grid-template-columns:1fr 2fr;gap:7mm;margin-top:5mm"><div><h3>Le Trafic</h3>
{swrow([('#f0f1f1','Carrosserie'),('#bebebe','Carrosserie ombrée'),('#5b5e66','Vitres, jantes'),('#231e25','Pneus, contour')],4)}</div>
<div><h3>Couleurs d’interface par personnage <span class="tag t-ok">code</span></h3>
{swrow([('#4fa3ff','Georges — point bleu, pastille'),('#ffa53a','Harley — point orange, pastille'),('#e63946','Cœurs pleins'),('#ffd166','Or : cadres, titres, biscuit'),('#2b2340','Violet nuit : pastilles'),('#1a1428','Noir violet : panneaux')],6)}</div></div>
<div class="note" style="margin-top:3mm"><b>Note :</b> les verts de la crête (#37643E, #4F8148, #669E52) sont lus sur l’image ; les autres valeurs sont regroupées par quantification. Vérifier à l’œil avant toute reproduction.</div>''',key='pal1')

page(f'''<div class="kick">2.3 · Palette</div><h1 style="margin-bottom:3mm">Nuanciers — environnements et interface</h1>
<div class="cols" style="grid-template-columns:1.25fr 1fr;gap:8mm"><div>
<h3>Forêt crépusculaire <span class="tag t-ok">code + échantillons</span></h3>
<div class="frame" style="margin-bottom:2.5mm">{img('forest_bg.jpg',style='width:100%;height:28mm;object-fit:cover')}</div>
<p class="cap" style="margin-bottom:1mm">Ciel (thème forêt défini dans le code) :</p>
{swrow([('#6b5ca5','Ciel haut'),('#f6b48b','Ciel bas · horizon'),('#4d6b57','Collines lointaines'),('#3b5a45','Collines proches'),('#5f9e3a','Herbe'),('#8fd16a','Herbe claire'),('#8a5a33','Terre'),('#5c3b22','Terre profonde'),('#7b7f86','Roche')],9)}
<p class="cap" style="margin:2mm 0 1mm">Échantillons dans les illustrations et props :</p>
{swrow([('#467151','Feuillage'),('#294d46','Sous-bois'),('#908b9b','Brume'),('#b9ad89','Sable/chemin'),('#98798d','Mauve lointain'),('#553f65','Arbre pourpre'),('#5c9eaf','Rune (cyan)'),('#9267d8','Champignon violet'),('#f4f181','Lanterne')],9)}
<h3 style="margin-top:3mm">Route de campagne</h3>
<div class="frame" style="margin-bottom:2.5mm">{img('end_trafic.jpg',style='width:100%;height:22mm;object-fit:cover;object-position:50% 30%')}</div>
{swrow([('#74bcd1','Ciel'),('#cae6f0','Nuage'),('#6d7c80','Montagne'),('#5f8269','Collines'),('#4c4e55','Bitume'),('#f6d259','Ligne jaune, panneaux'),('#8f5b34','Terre du bas-côté'),('#733b37','Toit de la maison'),('#f8c77d','Mur de la maison')],9)}</div>
<div><h3>Interface et boutons</h3><div class="cols c3" style="gap:2mm;margin-bottom:3mm"><div class="stage" style="height:22mm">{img('btn_jump.png',style='height:17mm',cls='pix')}</div><div class="stage" style="height:22mm">{img('btn_sniff.png',style='height:17mm',cls='pix')}</div><div class="stage" style="height:22mm">{img('btn_dig.png',style='height:17mm',cls='pix')}</div></div>
{swrow([('#881d1a','Rouge boutons'),('#c3483a','Rouge clair'),('#d3d2d2','Gris argenté'),('#0f0606','Contour'),('#ffd166','Or UI'),('#fff3c4','Parchemin (menus)'),('#c9a227','Filet doré'),('#2b2340','Violet nuit')],4)}
<h3 style="margin-top:5mm">Rôle des couleurs</h3>
{table(['Couleur','Rôle'],[['Or / jaune','Ce qui se prend ou se lit : biscuits, titres, cadres, halo interactif'],['Cyan','Ce qui s’éveille : rune, halo d’action'],['Rouge','Danger et vie : pièges à loup, cœurs, boutons d’action'],['Violet profond','Ambiance nocturne, fonds d’interface, contraste du premier plan'],['Vert vif','Checkpoint, zone d’arrivée']],['24%','76%'])}</div></div>''',key='pal2')

page(f'''<div class="kick">2.4 · Direction artistique par famille</div><h1 style="margin-bottom:4mm">Personnages, décors, objets, effets</h1>
<div class="cols c2" style="gap:5mm">
<div class="card"><h3>Personnages {OK}</h3><ul><li>Silhouettes <b>très distinctes</b> : Georges, grand et carré (corps ≈ 48×112 px) ; Harley bas et allongé (≈ 54×50 px).</li><li>Proportions « chibi » : tête large, mains et pieds lisibles, yeux nets (lunettes noires pour Georges).</li><li>Vue de profil 3/4, regard vers la droite par défaut ; les sprites sont retournés en miroir selon la direction — <b>sauf les manifestants</b> (pancartes lisibles).</li><li>Pieds ancrés sur la même ligne dans toutes les animations (cellule fixe par personnage).</li></ul></div>
<div class="card"><h3>Environnements {OK}</h3><ul><li>Forêt : terrain en tuiles de 64 px (herbe, terre, terre profonde, bords, pentes), îlots flottants, rondins et champignons comme plateformes.</li><li>Profondeur par plans : fond peint → arbres lointains teintés de bleu-gris → terrain → buissons → personnages → herbes en avant-plan.</li><li>Gouffres noyés dans une ombre (« pit_shade ») plutôt que de laisser voir le fond.</li><li>Route : ciel, montagnes, collines, arbres sur 4 couches ; bitume à lignes jaunes, bas-côté, bosses.</li></ul></div>
<div class="card"><h3>Objets {OK}</h3><ul><li>Même ligne que les décors mais halo ou contour renforcé s’ils sont interactifs.</li><li>Catalogue de forêt : 78 images (pierre runique, portes, lanternes, coffres, panneaux, clés, gemmes, potions, champignons, lianes…).</li><li>Plusieurs objets de gameplay sont encore des formes dessinées par le code (levier, dalle, caisse, biscuit) {tag('env','PROVISOIRE')}.</li></ul></div>
<div class="card"><h3>Effets visuels {OK}</h3><ul><li>Particules générées en code : étincelles de biscuit, poussière de creusement, ondes d’aboiement, étoiles d’impact, poussière de roues.</li><li>Étoile « POW ! BOING ! » en texte pixel sur éjection d’un manifestant ; flash blanc d’écran au radar.</li><li>Lumières douces additives (rayons de soleil niveau 2) ; clignotement lors de l’invulnérabilité.</li><li>Dossier <span class="pxlabel">assets/effects</span> vide : aucun effet n’est encore dessiné à la main {tag('todo')}.</li></ul></div></div>''')

page(f'''<div class="kick">2.5 · Cohérence visuelle</div><h1 style="margin-bottom:4mm">Règles de cohérence — à respecter pour tout nouvel asset</h1>
<div class="cols c2" style="gap:8mm"><div><h4 style="color:#2f6a12">À faire</h4>
<div class="card" style="margin-bottom:3mm;font-size:8.6pt;padding:3.5mm"><ul style="margin:0"><li>Dessiner sur <b>fond vert chroma</b> uni, une animation par planche, frames alignées sur une ligne de sol.</li><li>Garder un contour foncé violacé (jamais noir pur plat) et 2–3 tons d’ombre.</li><li>Éclairer depuis l’horizon bas : reflets chauds, ombres violettes.</li><li>Ancrer les pieds sur la même ligne ; mêmes proportions que les cellules existantes.</li><li>Respecter les couleurs d’identité : <b>rouge à carreaux = Georges</b>, <b>poil doré + dos gris-bleu = Harley</b>, <b>crête verte + cuir noir = manifestants</b>.</li><li>Ajouter un halo coloré (or ou cyan) à tout ce qui est utilisable par le joueur.</li><li>Textes en <b>Pixelify Sans</b>, accents français obligatoires, ton court et tutoyant (« Saute par-dessus ! »).</li></ul></div>
<h4 style="color:#8d1b1b">À éviter</h4><div class="card" style="font-size:8.6pt;padding:3.5mm"><ul style="margin:0"><li>Dégradés lisses ou flous dans un sprite ; anti-aliasing mou en bordure.</li><li>Sang, gore, armes ; la violence reste « cartoon ».</li><li>Retourner en miroir un élément portant du texte.</li><li>Mélanger deux densités de pixels dans une même scène.</li></ul></div></div>
<div><h4>Densité cible (observée)</h4>{table(['Famille','Taille de référence'],[['Harley','cellule 264×228 px, affichage ×0,42'],['Georges','cellule 272×296 px, affichage ×0,52'],['Manifestant','cellule 218×300 px'],['Trafic','640×303 px (échelle jeu 0,5)'],['Tuiles de forêt','128 px source → 64 px en jeu'],['Props forêt','×0,5 de la planche source'],['Fonds forêt / écrans','1920×1072 px'],['Boutons tactiles','≈ 256×256 px']],['40%','60%'])}
<div class="stage" style="margin-top:3mm;height:50mm;gap:6mm">{img('dog_idle_f0.png',style='height:28mm',cls='pix')}{img('human_idle_f0.png',style='height:44mm',cls='pix')}{img('villain_sign_tall.png',style='height:44mm',cls='pix')}</div>
<p class="cap">Échelle relative des trois familles de personnages dans le jeu (Georges ≈ 2 × Harley).</p></div></div>''')
