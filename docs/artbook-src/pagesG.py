from lib import *
OK=tag('ok'); ENV=tag('env'); TODO=tag('todo'); CPT=tag('cpt')
YES='<span style="color:#2f6a12;font-weight:700">✔</span>'; NO='<span style="color:#8d1b1b;font-weight:700">✖</span>'; NA='<span style="color:#b9b0c8">n/a</span>'
opener(7,'Animations et effets visuels','Ce qui bouge déjà, ce qui manque, ce qu’il faut dessiner ensuite.','end_road.jpg',['Catalogue des animations','Spritesheets disponibles','Animations manquantes','Effets de particules et transitions'],'50% 50%')

page(f'''<div class="kick">7.1 · Catalogue</div><h1 style="margin-bottom:3mm">Toutes les animations, par entité</h1>
{table(['Animation','Harley','Georges','Manifestant','Trafic','Remarque'],[
['Idle',f'{YES} 6 fr · 5 fps',f'{YES} 6 fr · 5 fps',f'{YES} poses fixes','—','boucle'],
['Marche',f'{NO}',f'{NO}',f'{YES} shout/push 4 fps','—','pas de marche lente : seule la course existe'],
['Course',f'{YES} 6 fr · 12 fps',f'{YES} 8 fr · 14 fps',NA,f'{YES} roues (code)','boucle'],
['Saut',f'{YES} 4 fr (0-2)',f'{YES} 4 fr (0-2)',f'{YES} rebond (code)','—','la 4e frame sert de réception'],
['Chute',f'{YES} 2 fr · 6 fps',f'{YES} 2 fr · 6 fps',NA,NA,'boucle'],
['Réception',f'{YES} 3 fr · 14 fps',f'{YES} 3 fr · 14 fps',NA,f'{YES} suspension (code)','après 0,45 s de vol'],
['Réaction (dégât)',f'{YES} 3 fr · 10 fps',f'{YES} 3 fr · 10 fps',f'{NO}','—','Georges : lunettes retirées'],
['Mort',f'{NO} (repli : dégât)',f'{YES} 5 fr · 8 fps',NA,NA,'étoiles + fumée'],
['Interaction',f'{YES} 4 fr · 10 fps',f'{YES} 4 fr · 9 fps',NA,NA,'levier, rocher, repli'],
['Flair / creuser / aboyer',f'{YES} 5 / 5 / 4 fr',NA,NA,NA,'spécifiques à Harley'],
['Attaque',NA,NA,f'{YES} « push » (pose)',f'{YES} choc (code)','aucune attaque du héros : décision implicite'],
['Impact / éjection',NA,NA,f'{NO} (code : rotation)',f'{YES} POW (code)','repli : rotation + étoile'],
['Destruction','—','—',NA,NA,'aucune destruction d’objet'],
['Poussée d’un rocher',NA,f'{NO} (course lente)',NA,NA,'à dessiner'],
['Transition de niveau','écran de fin illustré, flash blanc, rappel de carte d’intro','','','','voir 7.4']],['16%','15%','15%','16%','15%','23%'])}
<p class="cap" style="margin-top:2mm">Réglages (fps, boucle, frames, repli, priorité, blocage du mouvement) : <span class="pxlabel">src/config/animations.ts</span>. Priorités : mort 20 › dégât 10 › interaction/aboiement/flair/creusement 5 › réception 1.</p>''',key='anims')

page(f'''<div class="kick">7.2 · Spritesheets disponibles</div><h1 style="margin-bottom:3mm">Des planches vertes aux bandes d’animation</h1>
<div class="cols" style="grid-template-columns:1.2fr 1fr;gap:8mm"><div>
<div style="display:flex;gap:2mm;align-items:stretch;margin-bottom:3mm">
<div class="card g" style="flex:1;padding:2.5mm;font-size:7.5pt"><b>1 · Planche source</b><br>JPG ~2576×1438, fond vert chroma, une animation par planche</div><div style="align-self:center;color:var(--red)">→</div>
<div class="card g" style="flex:1;padding:2.5mm;font-size:7.5pt"><b>2 · Détourage</b><br>retire le vert, nettoie les contours</div><div style="align-self:center;color:var(--red)">→</div>
<div class="card g" style="flex:1;padding:2.5mm;font-size:7.5pt"><b>3 · Normalisation</b><br>même échelle, cellule fixe, pieds alignés</div><div style="align-self:center;color:var(--red)">→</div>
<div class="card g" style="flex:1;padding:2.5mm;font-size:7.5pt"><b>4 · Export</b><br>bande WebP + manifeste JSON</div></div>
<div class="cols c2" style="gap:3mm"><div><div class="frame">{img('s_dog_idle.jpg',style='width:100%')}</div><p class="cap">dog/idle.jpg — source</p></div><div><div class="frame">{img('s_human_run.jpg',style='width:100%')}</div><p class="cap">human/run.jpg — source</p></div><div><div class="frame">{img('s_dog_dig.jpg',style='width:100%')}</div><p class="cap">dog/dig.jpg — source</p></div><div><div class="frame">{img('s_human_death.jpg',style='width:100%')}</div><p class="cap">human/death.jpg — source</p></div></div>
<p class="cap">Outil : <span class="pxlabel">npm run sprites</span> (Python, Pillow, numpy, scipy). Contrôle visuel : <span class="pxlabel">tools/preview_sprites.py</span>.</p></div>
<div><h4>Bandes produites</h4>{table(['Fichier','Cellule','Frames','État'],[
['dog_idle / run','264×228','6 / 6',st('dispo')],['dog_jump / landing / fall','264×228','4 / 3 / 2',st('dispo')],['dog_hurt / interact','264×228','3 / 4',st('dispo')],['dog_bark / sniff / dig','264×228','4 / 5 / 5',st('dispo')],
['human_idle / run','272×296','6 / 8',st('dispo')],['human_jump / landing / fall','272×296','4 / 3 / 2',st('dispo')],['human_hurt / interact','272×296','3 / 4',st('dispo')],['human_death','272×296','5',st('dispo')],
['villain','218×300','4 poses',st('amel')],['trafic','640×303','1 image',st('amel')]],['44%','22%','18%','16%'])}
<div class="note" style="margin-top:3mm"><b>Particularité :</b> les planches n’étaient pas dessinées à la même taille ; le script les remet à l’échelle (facteur « sourceScale » par animation, ex. 0,436 – 0,518 pour Harley) pour que le personnage garde la même taille d’une animation à l’autre.</div>
<div class="stage" style="padding:3mm;gap:2mm">{img('dog_run_f0.png',style='height:20mm',cls='pix')}{img('dog_run_f1.png',style='height:20mm',cls='pix')}{img('dog_run_f2.png',style='height:20mm',cls='pix')}{img('human_run_f0.png',style='height:26mm',cls='pix')}{img('human_run_f2.png',style='height:26mm',cls='pix')}</div></div></div>''')

def ghost(src,label,sub,h=26,prio=''):
    return f'<div style="border:.4mm dashed #8f7fd0;border-radius:2mm;padding:2.5mm;background:#faf8ff;text-align:center"><div style="height:{h+4}mm;display:flex;align-items:flex-end;justify-content:center">{img(src,style=f"height:{h}mm;opacity:.28;filter:grayscale(1)",cls="pix")}</div><div style="font-family:Pixelify;font-size:8pt;color:#4a3a8c;margin-top:1mm">{label}</div><div style="font-size:6.8pt;color:var(--mut)">{sub}</div></div>'
page(f'''<div class="kick">7.3 · Animations manquantes</div><div style="display:flex;justify-content:space-between;align-items:baseline"><h1 style="margin-bottom:3mm">À dessiner ensuite</h1><span>{CPT} <span class="cap">planche conceptuelle : silhouettes fantômes des sprites existants, pas des assets</span></span></div>
<div style="display:grid;grid-template-columns:repeat(5,1fr);gap:3mm">
{ghost('dog_hurt_f2.png','Harley · mort','3-5 frames · repli actuel : dégât',20)}{ghost('dog_run_f2.png','Harley · faufilement','2-4 frames · ventre à terre',20)}{ghost('dog_idle_f2.png','Harley · victoire','4-6 frames · saut de joie, queue',20)}{ghost('human_run_f1.png','Georges · poussée','4-6 frames · bras tendus',30)}{ghost('human_landing_f1.png','Georges · accroupi','2-3 frames · dalle, terrier',30)}
{ghost('human_idle_f0.png','Georges · conduite','1-2 frames · volant',30)}{ghost('human_idle_f3.png','Georges · victoire','4-6 frames · poing en l’air',30)}{ghost('villain_push.png','Manifestant · coup reçu','2-3 frames · éjection',30)}{ghost('villain_shout.png','Manifestant · chute','3 frames · au sol',30)}{ghost('villain_sign_small.png','Manifestants · variantes','visages, tenues, pancartes',30)}</div>
<h3 style="margin:4mm 0 2mm">Priorité proposée {ENV}</h3>
{table(['Priorité','Animation','Pourquoi'],[['1','Harley : mort','Seul personnage sans réaction de défaite propre ; le repli « dégât » est lisible mais atone.'],['2','Manifestant : coup reçu / chute','Cœur du niveau 3 aujourd’hui joué par code (rotation + étoile).'],['3','Georges : poussée','Mécanique centrale du niveau 2, aujourd’hui sans pose dédiée.'],['4','Victoire (les deux)','Les écrans de fin sont des illustrations ; une animation en jeu renforcerait les retrouvailles.'],['5','Variantes de manifestants','Répétition visible dans les groupes denses du niveau 3.']],['10%','35%','55%'])}''')

page(f'''<div class="kick">7.4 · Effets et transitions</div><h1 style="margin-bottom:3mm">Particules, lumière, transitions</h1>
<div class="cols" style="grid-template-columns:1.3fr 1fr;gap:8mm"><div>
{table(['Effet','Déclencheur','Réalisation','État'],[
['Étincelles de biscuit','Ramassage','Particules « spark » générées par le code',st('prov')],
['Poussière de terre','Creusement','Particules « dot »',st('prov')],
['Onde d’aboiement','Aboiement','Anneau + particules',st('prov')],
['Anneau de changement','TAB','Anneau en expansion',st('prov')],
['Étoile « POW ! BOING ! »','Impact du van','Texte pixel animé + étincelles',st('prov')],
['Poussière / étincelles de roues','Conduite, freinage','Particules du véhicule',st('prov')],
['Flash blanc','Radar, chute dans le vide','Flash de caméra',st('dispo')],
['Rayons de soleil','Sortie de forêt (N2)','Image « soft_glow » additive',st('dispo')],
['Ombre des gouffres','Gouffres','« pit_shade » (dégradé généré)',st('prov')],
['Halo interactif','Objets utilisables','Contour animé (utils/highlight)',st('dispo')],
['Balancement des lianes','Décor','Oscillation (« sway »)',st('dispo')],
['Effets dessinés à la main','—','Dossier assets/effects vide',st('creer')]],['26%','22%','37%','15%'])}</div>
<div><h4>Transitions et mises en scène</h4>
<ul><li><b>Carte d’intro</b> en début de niveau (cadre or sur fond sombre), fermée par un appui ou au bout de 5,5 s.</li><li><b>Retrouvailles</b> : la scène joue 1,6 s avant l’écran de fin illustré.</li><li><b>Écrans de fin</b> : illustration plein écran + bloc de stats + boutons.</li><li><b>Départ du van</b> au N2 (son moteur).</li><li><b>Arrivée automatique</b> au N3 (pilote automatique).</li><li><b>Caméra</b> : glisse vers le personnage actif, avance de 90 px, flash blanc sur chute.</li></ul>
<div class="cols c2" style="gap:3mm"><div class="frame">{img('c_f1_4.jpg',style='width:100%;height:30mm;object-fit:cover;object-position:50% 60%')}</div><div class="frame">{img('r3_2.jpg',style='width:100%;height:30mm;object-fit:cover;object-position:60% 60%')}</div></div>
<p class="cap">Halo cyan d’un objet interactif · étoile d’impact du van.</p>
<div class="note v"><b>À concevoir :</b> fondu entre niveaux, animation d’apparition au checkpoint, météo et ambiance (brume, lucioles dessinées), effets d’eau pour le gouffre.</div></div></div>''')

# =========== CH 8 UI
opener(8,'Interface utilisateur','Pixel art, cadres dorés sur fond violet nuit, boutons ronds rouges.','title_bg.jpg',['Écran-titre','HUD de plateforme','HUD de conduite','Menus et écrans de fin','Typographie, boutons, formats d’écran'],'50% 50%')
def callout(n,x,y,c='#c51b1f'): return f'<div style="position:absolute;left:{x}%;top:{y}%;width:6mm;height:6mm;margin:-3mm;border-radius:50%;background:{c};color:#fff;font-family:Pixelify;font-size:9pt;display:flex;align-items:center;justify-content:center;border:.5mm solid #fff;box-shadow:0 .3mm 1mm rgba(0,0,0,.5)">{n}</div>'
def shot(src,calls,w='100%'):
    return f'<div class="frame" style="position:relative;width:{w}">{img(src,style="width:100%")}'+''.join(callout(*c) for c in calls)+'</div>'
page(f'''<div class="kick">8.1 · Écran-titre et menus</div><h1 style="margin-bottom:3mm">Le seuil du jeu</h1>
<div class="cols" style="grid-template-columns:1.25fr 1fr;gap:8mm"><div>{shot('title.jpg',[(1,50,22),(2,50,70),(3,31,84),(4,50,97)])}<p class="cap">Capture réelle de l’écran-titre.</p>
<div class="frame" style="margin-top:3mm">{img('pause.jpg',style='width:100%;height:50mm;object-fit:cover;object-position:50% 55%')}</div><p class="cap">Menu pause (capture) : parchemin crème, boutons dorés.</p></div>
<div>{table(['#','Élément','Description'],[
['1','Logo','« Georges &amp; Harley Adventures » peint, rebondit en boucle ; étoiles et paillettes.'],
['2','Bouton JOUER','Bouton pixel-art orange avec icône ▶ ; Entrée ou Espace fonctionnent aussi. Reprend au dernier niveau débloqué.'],
['3','Niveau 1 / 2 / 3','Trois pastilles ; un niveau verrouillé affiche « Niveau 2 × » en gris.'],
['4','Consigne','« Clique sur JOUER — ou appuie sur Entrée / Espace » (tactile : « Touche JOUER pour commencer »).']],['6%','22%','72%'])}
<h4 style="margin-top:4mm">Menu pause {OK}</h4>
<p>Reprendre · Recommencer · Son : activé/coupé (mémorisé) · Voir les animations · Menu principal · Plein écran (si le navigateur le permet).</p>
<h4>Banc d’animations {OK}</h4><p>Outil interne (touche V ou <span class="pxlabel">?anims</span>) pour visionner chaque animation en boucle.</p>
<div class="note v"><b>À concevoir :</b> écran d’options (volume séparé musique / effets, contrôles, langue), écran de crédits, sélection de niveau illustrée (aujourd’hui : trois pastilles), écran de chargement.</div></div></div>''')

page(f'''<div class="kick">8.2 · HUD de plateforme</div><h1 style="margin-bottom:3mm">Ce que le joueur lit en jouant</h1>
<div class="cols" style="grid-template-columns:1.35fr 1fr;gap:8mm"><div>{shot('c_f2_0.jpg',[(1,6,6),(2,48,6),(3,8,15),(4,78,7),(5,95,6),(6,50,29),(7,50,97),(8,34,58)])}<p class="cap">Capture du niveau 2 (deux personnages). Au niveau 1, la pastille « changer » est masquée.</p></div>
<div>{table(['#','Élément','Rôle'],[
['1','Compteur de biscuits','Pastille ronde violette : icône biscuit + « n / total ».'],
['2','Personnage actif','Pastille avec point de couleur (bleu = Georges, orange = Harley) et le rappel « TAB ».'],
['3','Cœurs','Une rangée de 3 cœurs par personnage, rouge plein / noir transparent.'],
['4','Bouton CHANGER','Pastille orange avec portrait du personnage inactif et ⇄ ; cliquable / touchable.'],
['5','PAUSE','Bouton rouge pixel-art.'],
['6','Carte d’intro / bulles','Cadre or sur fond sombre (intro) ; bulles crème pour les indices.'],
['7','Aide des touches','Ligne discrète en bas d’écran (PC uniquement).'],
['8','Bulle contextuelle','« Un aboiement réveillerait la pierre », « Seul Georges… ».']],['6%','28%','66%'])}
<div class="note" style="margin-top:3mm"><b>Tactile :</b> les boutons ronds (gauche, droite, saut, flair, creuser, aboyer) apparaissent en bas ; creuser et aboyer ne s’affichent que si Harley est actif.</div></div></div>''')

page(f'''<div class="kick">8.3 · HUD de conduite</div><h1 style="margin-bottom:3mm">Tableau de bord du Trafic</h1>
<div class="cols" style="grid-template-columns:1.35fr 1fr;gap:8mm"><div>{shot('r3_1.jpg',[(1,6,6),(2,6,16),(3,50,6),(4,91,17),(5,95,6),(6,47,29)])}<p class="cap">Capture du niveau 3. Les pédales tactiles apparaissent en bas de l’écran.</p>
<div class="cols c3" style="gap:3mm;margin-top:2mm"><div class="stage" style="height:22mm;background:#ffadad22"><span style="font-family:Pixelify;color:#ffadad;font-size:12pt">◀ FREIN</span></div><div class="stage" style="height:22mm"><span style="font-family:Pixelify;color:#ffd166;font-size:12pt">♪ KLAXON</span></div><div class="stage" style="height:22mm"><span style="font-family:Pixelify;color:#b7e4c7;font-size:12pt">GAZ ▶</span></div></div><p class="cap">Pédales tactiles (couleurs relevées dans le code ; rendu actuel dessiné par le code).</p></div>
<div>{table(['#','Élément','Rôle'],[
['1','Biscuits','« n / 34 ».'],['2','Manifestants','Compteur de manifestants renversés « n / 25 ».'],['3','Barre de progression','Van → maison : position sur 19 800 px.'],['4','Compteur de vitesse','Cadran à aiguille, km/h au centre.'],['5','PAUSE','Identique à la plateforme.'],['6','Bulles d’annonce','« Dégage la route ! » etc. ; encadré de contrôles au départ.']],['6%','32%','62%'])}
<div class="note" style="margin-top:3mm"><b>Fin de niveau :</b> biscuits, manifestants renversés, temps — les mêmes boutons que la plateforme.</div></div></div>''')

page(f'''<div class="kick">8.4 · Écrans de fin</div><h1 style="margin-bottom:3mm">Victoire et défaite</h1>
<div class="cols c3" style="gap:5mm"><div><div class="frame">{img('end_forest.jpg',style='width:100%')}</div><p class="cap"><b>Niveau 1</b> — « Retrouvailles ! »</p></div><div><div class="frame">{img('end_trafic.jpg',style='width:100%')}</div><p class="cap"><b>Niveau 2</b> — « Enfin ! On peut rentrer ! »</p></div><div><div class="frame">{img('end_road.jpg',style='width:100%')}</div><p class="cap"><b>Niveau 3</b> — « Enfin à la maison ! »</p></div></div>
<div class="cols c2" style="gap:8mm;margin-top:3mm"><div><h4>Écran de victoire {OK}</h4><ul><li>Illustration pleine page ; fond assombri si l’écran n’a pas le même ratio.</li><li>Colonne de statistiques posée à un endroit libre du dessin (<span class="pxlabel">outroLayout</span> : x, y en fractions de l’image).</li><li>Contenu : « Biscuits : n / total », « Temps : m:ss » (et manifestants au niveau 3).</li><li>Boutons : <b>Niveau suivant ▶</b> (primaire) · Rejouer · Menu principal. Si le niveau suivant n’existe pas : « Le prochain niveau arrive bientôt ! ».</li></ul></div>
<div><h4>Écran de défaite {tag('env','INEXISTANT PAR CHOIX')}</h4><ul><li>Il n’y a <b>pas d’écran de défaite</b> : la mort déclenche une réapparition au checkpoint (voir 6.4).</li><li>Les menus « Rejouer / Recommencer » restent accessibles depuis la pause.</li><li>Si une défaite explicite est un jour souhaitée (course chronométrée, vies limitées), elle est <b>à concevoir</b>.</li></ul>
<div class="note v">Les écrans d’interface sont montrés par leurs illustrations : une capture de l’écran de fin en jeu n’a pas pu être réalisée dans ce rendu (l’animation d’arrivée dépend de la vitesse de la machine).</div></div></div>''')

page(f'''<div class="kick">8.5 · Typographie, icônes, adaptation</div><h1 style="margin-bottom:3mm">Une même langue visuelle sur tous les écrans</h1>
<div class="cols" style="grid-template-columns:1fr 1fr 1fr;gap:6mm">
<div><h3>Typographie {OK}</h3><div class="stage" style="flex-direction:column;align-items:flex-start;padding:4mm"><div style="font-family:Pixelify;font-weight:700;font-size:20pt;color:var(--gold)">Pixelify Sans</div><div style="font-family:Pixelify;font-size:11pt;color:#fff">Abcdefghij 0123456789 é è à ç !?</div><div style="font-family:Pixelify;font-size:8pt;color:#cfc6ea;margin-top:2mm">Police pixel unique, chargée avant le démarrage du jeu.</div></div>
{table(['Usage','Taille en jeu'],[['Titres de carte / fin','34–36 px'],['Boutons de menu','22–26 px'],['Textes d’aide','22–30 px'],['Compteurs HUD','28 px'],['Libellés d’état','18–22 px']],['58%','42%'])}
<p class="cap">Le logo (« Georges &amp; Harley Adventures ») est une image peinte et non une police.</p></div>
<div><h3>Icônes et boutons {OK}</h3><div class="stage" style="gap:2mm;padding:3mm;flex-wrap:wrap">{img('btn_jump.png',style='height:14mm',cls='pix')}{img('btn_sniff.png',style='height:14mm',cls='pix')}{img('btn_dig.png',style='height:14mm',cls='pix')}{img('btn_bark.png',style='height:14mm',cls='pix')}{img('btn_left.png',style='height:14mm',cls='pix')}{img('btn_right.png',style='height:14mm',cls='pix')}</div>
<ul style="margin-top:2mm"><li>Boutons d’action : disques rouges / gris à contour sombre, pictogramme + libellé.</li><li>Pastilles de HUD : rectangles arrondis violet nuit (55 % d’opacité).</li><li>Cadres : filet or #FFD166 sur fond #1A1428.</li><li>Menus : parchemin #FFF3C4, boutons dorés.</li><li>Cœurs : rouge #E63946 avec reflet.</li></ul>
<div class="note"><b>À améliorer :</b> pictogrammes du biscuit, des cœurs et du cadran sont encore dessinés par le code {st('prov')}.</div></div>
<div><h3>Formats d’écran {OK}</h3><div class="stage" style="flex-direction:column;align-items:stretch;padding:3mm;background:#2b2340"><svg viewBox="0 0 360 150" style="width:100%"><rect x="5" y="5" width="130" height="100" fill="none" stroke="#9ad1ff" stroke-width="2"/><text x="70" y="118" text-anchor="middle" fill="#9ad1ff" font-size="9" font-family="Inter">4:3 · 1000×720 (min)</text><rect x="145" y="5" width="178" height="100" fill="none" stroke="#ffd166" stroke-width="2"/><text x="234" y="118" text-anchor="middle" fill="#ffd166" font-size="9" font-family="Inter">16:9 · 1280×720 (défaut)</text><rect x="5" y="127" width="350" height="20" fill="none" stroke="#7dff9b" stroke-width="2"/><text x="180" y="140" text-anchor="middle" fill="#7dff9b" font-size="9" font-family="Inter">21:9 · 1800×720 (max)</text></svg></div>
<ul style="margin-top:2mm"><li>Hauteur logique fixe : <b>720 px</b>. Largeur variable de <b>1000 à 1800 px</b> pour éviter les bandes noires.</li><li>Zoom de caméra 1,3× en plateforme.</li><li>Rotation et plein écran gérés ; test en émulation tactile 844×390.</li><li>Zones de sécurité des boutons tactiles : coins bas.</li></ul>
<p class="cap">Schéma {CPT} d’après <span class="pxlabel">config/gameConfig.ts</span>.</p></div></div>''')

# =========== CH 9 audio
opener(9,'Audio et immersion','Onze effets sonores de synthèse, un moteur qui chante, et… pas encore de musique.','forest_bg.jpg',['Ce qui existe','Effets sonores','Ce qui manque','Pistes d’ambiance'],'50% 30%')
page(f'''<div class="kick">9.1 · Ce qui existe</div><h1 style="margin-bottom:3mm">Un son 100 % synthétisé, sans fichier audio</h1>
<div class="cols" style="grid-template-columns:1.4fr 1fr;gap:8mm"><div>
{table(['Son','Quand','Nature du son (code)','Entité'],[
['biscuit','Ramassage','Deux bips rapides montants + scintillement','Les deux'],
['jump','Saut','« boop » montant ; ×0,8 (Georges) / ×1,15 (Harley)','Les deux'],
['bounce','Tremplin champignon','« boing » élastique','Les deux'],
['dig','Creusement','Bruits de grattage + coups sourds','Harley'],
['bark','Aboiement, klaxon (réponse), « Wouf ! »','Onde sciée 430→215 Hz filtrée + souffle','Harley'],
['engine','Démarrage du van','Toux du démarreur puis grondement 48→95 Hz','Trafic'],
['(moteur continu)','Conduite','Hauteur liée à la vitesse, plus fort sous gaz','Trafic'],
['bonk','Impact manifestant','Choc sourd + « boing » ascendant','Trafic'],
['land','Atterrissage / porte','Choc de suspension','Trafic'],
['skid','Freinage','Crissement 1 250→1 100 Hz','Trafic'],
['honk','Klaxon','Deux carrés 392 + 494 Hz « tuut-tuut »','Trafic'],
['flash','Radar','Clic d’appareil + sifflement','Trafic']],['16%','28%','42%','14%'])}
<p class="cap" style="margin-top:2mm">Source : <span class="pxlabel">src/audio/Sfx.ts</span>, <span class="pxlabel">src/driving/EngineSound.ts</span>. Pour remplacer un son synthétique, charger un asset audio nommé <span class="pxlabel">sfx_&lt;nom&gt;</span> (par ex. <span class="pxlabel">sfx_bark</span>) : il est joué à la place. Option « Son » dans le menu pause (mémorisée).</p></div>
<div><div class="stage" style="flex-direction:column;align-items:stretch;padding:4mm"><div class="pxlabel" style="color:var(--gold);font-size:8pt;margin-bottom:2mm">FORMES D’ONDE — D’APRÈS LES PARAMÈTRES {CPT}</div>
<svg viewBox="0 0 300 150" style="width:100%"><g fill="none" stroke-width="2.5"><path d="M5 25 q10 -18 20 0 t20 0 t20 0 t20 0 t20 0" stroke="#ffd166"/><path d="M5 60 q8 -20 16 0 t14 0 t12 0 t10 0 t9 0 t8 0 t7 0" stroke="#9ad1ff"/><path d="M5 95 q18 -20 36 0 t30 0 t24 0 t18 0 t14 0" stroke="#ffa53a"/><path d="M5 130 l15 -15 l15 30 l15 -30 l15 30 l15 -30 l15 30 l15 -30 l15 30 l15 -30 l15 30" stroke="#7dff9b"/></g><g fill="#cfc6ea" font-size="8" font-family="Inter"><text x="215" y="22">biscuit</text><text x="215" y="57">jump</text><text x="215" y="92">bark</text><text x="215" y="132">honk</text></g></svg></div>
<div class="note" style="margin-top:3mm"><b>Atout :</b> aucune dépendance de fichier, poids nul. <b>Limite :</b> couleur sonore « chiptune » unique, aucune voix, aucun ambiance.</div>
<div class="note v"><b>Verrou audio :</b> le son ne démarre qu’après le premier appui clavier/tactile (contrainte des navigateurs).</div></div></div>''',key='audio')

page(f'''<div class="kick">9.2 · À concevoir</div><h1 style="margin-bottom:3mm">Musique, ambiances, voix</h1>
<div class="note r"><b>La musique n’existe pas.</b> Le README précise : « La musique sera ajoutée séparément. » Aucune piste, aucun thème, aucun style n’est défini.</div>
{table(['Besoin','Détail suggéré {ENV}','Statut'],[
['Thème principal','Écran-titre : mélodie chaleureuse, chemin, coucher de soleil.',TODO],
['Musique de forêt (N1)','Mystère doux, instruments boisés / célesta ; tempo calme ; boucle.',TODO],
['Musique de forêt (N2)','Variante à deux voix : une par personnage, qui se mêlent à l’arrivée.',TODO],
['Musique de route (N3)','Plus rythmée (arcade) ; montée d’intensité vers la dernière ligne droite.',TODO],
['Jingle de fin de niveau','3 versions, une par illustration de fin.',TODO],
['Ambiances','Forêt : vent, oiseaux, lucioles ; route : vent, passage de voitures lointaines.',TODO],
['Pas de Harley / Georges','Pas sur l’herbe, la terre, le bois.',TODO],
['Sons de personnages','Halètement, grognement, cri de douleur ; voix de Georges (aucune aujourd’hui).',TODO],
['Sons d’interaction','Levier, dalle, porte de pierre qui coulisse, rune qui s’éveille, piège qui claque.',TODO],
['Sons d’ennemis','Cris des manifestants, pas, impact de pancarte.',TODO],
['Sons de véhicule','Portière, démarrage, boîte de vitesses (le moteur existe).',tag('env','PARTIEL')],
['Sons d’interface','Clic, survol, ouverture de menu, validation.',TODO],
['Feedback de dégât / de changement','Un son court distinct pour chacun (aujourd’hui muets).',TODO]],['24%','58%','18%'])}''')
