from lib import *
# ---------------- CHAPTER 1
opener(1,'Identité du jeu','Un homme, son petit chien, une forêt enchantée et le long chemin du retour.','forest_bg.jpg',['Nom et concept','Genre, plateformes, public','Pitch','Vision créative','Piliers du gameplay','Expérience recherchée','Inspirations'],'50% 40%')
page(f'''<div class="cols" style="grid-template-columns:1.25fr 1fr;gap:10mm;height:100%">
<div><div class="kick">1.1 · Identité</div><h1 style="margin-bottom:4mm">Georges &amp; Harley<br>Adventures</h1>
<p class="lead">Un plateformer 2D en pixel art où l’on alterne entre un homme et son chien pour se retrouver, traverser la forêt, puis rentrer à la maison.</p>
<div style="margin-top:4mm">{table(['Fiche','Contenu','Statut'],[
['Nom du jeu','<b>Georges &amp; Harley Adventures</b> (logo de l’écran-titre) · nom de code du dépôt : <i>GandH</i>',tag('ok')],
['Concept','Deux héros aux capacités complémentaires : Harley (petit terrier) et Georges (homme). Des puzzles de coopération, puis un niveau de conduite arcade.',tag('ok')],
['Genre','Plateformer 2D à énigmes coopératives (alternance de personnage) + conduite arcade à défilement horizontal',tag('ok')],
['Plateformes','Navigateur web — PC (clavier) et smartphone en paysage (tactile multi-doigts, plein écran). Phaser 3, TypeScript, Vite.',tag('ok')],
['Public cible','Non documenté. Indices : ton cartoon « sans sang », indices contextuels, tactile → tous publics / famille.',tag('env')],
['Distribution (stores, prix, date)','Aucune information.',tag('todo')],
['Langue','Français (textes du jeu et de l’interface)',tag('ok')]],['21%','62%','17%'])}</div></div>
<div><h4>Pitch</h4><div class="card d" style="margin-bottom:4mm"><p class="lead" style="color:#fff;font-size:10.5pt;margin:0">Harley s’est perdu dans la forêt. Guidé par une piste de biscuits, il retrouve Georges — son « papa ». Ensemble, ils doivent atteindre le Trafic garé à la sortie des bois, puis rentrer chez eux en dégageant la route des manifestants qui la bloquent.</p></div>
<div class="frame">{img('title_bg.jpg',style='width:100%;height:56mm;object-fit:cover;object-position:60% 70%')}</div><p class="cap">Illustration de l’écran-titre (source : art/source/ui/title_bg.jpg).</p>
<div class="note" style="margin-top:3mm"><b>Fil narratif implémenté :</b> perdu → retrouvailles → retrouver le van → route du retour → arrivée à la maison. Le niveau suivant (« level4 ») est débloqué par le code mais <b>n’existe pas encore</b>.</div></div></div>''',key='identite')

page(f'''<div class="kick">1.2 · Vision et piliers</div><h1 style="margin-bottom:5mm">Ce que le jeu veut faire ressentir</h1>
<div class="cols" style="grid-template-columns:1fr 1.45fr;gap:9mm">
<div><h4>Vision créative {tag('env')}</h4>
<p class="lead" style="font-size:10.5pt">Le merveilleux d’une forêt de conte, vécu avec la tendresse d’un duo du quotidien. Un jeu doux, lisible et drôle, qui récompense la curiosité plutôt que l’adresse pure.</p>
<h4 style="margin-top:4mm">Expérience recherchée {tag('env')}</h4>
<ul><li><b>Tendresse</b> — l’attachement homme-chien guide le récit et les écrans de fin.</li><li><b>Ingéniosité tranquille</b> — chaque obstacle a une solution qu’on trouve en changeant de point de vue (de personnage).</li><li><b>Comédie cartoon</b> — effets « POW / BOING », manifestants éjectés en tournoyant, jamais de sang.</li><li><b>Fluidité</b> — des sauts qui pardonnent, des indices qui apparaissent quand on hésite.</li></ul>
<div class="note v">Ces formulations sont une <b>synthèse du directeur artistique</b> tirée des comportements du prototype. À valider par l’auteur du jeu.</div></div>
<div><h4>Piliers du gameplay — déduits du prototype {tag('env')}</h4>
<div class="cols c2" style="gap:3.5mm">
<div class="card"><div class="big" style="font-size:15pt">01</div><h3>Deux héros, deux façons de jouer</h3><p style="margin:0">Harley flaire, creuse, aboie et se faufile ; Georges pousse, actionne, pèse. Aucun des deux ne finit seul le niveau 2.</p></div>
<div class="card"><div class="big" style="font-size:15pt">02</div><h3>Lisibilité d’abord</h3><p style="margin:0">Objets interactifs entourés d’un halo, panneaux explicatifs, bulles d’indice qui disparaissent une fois l’action faite.</p></div>
<div class="card"><div class="big" style="font-size:15pt">03</div><h3>Apprendre en jouant</h3><p style="margin:0">N1 : Harley seul (courir, flairer, creuser, aboyer). N2 : le changement de personnage. N3 : un autre mode, la conduite.</p></div>
<div class="card"><div class="big" style="font-size:15pt">04</div><h3>Douceur et collecte</h3><p style="margin:0">Pas de game over : 3 cœurs, puis retour au dernier checkpoint. Les biscuits sont un défi optionnel ; le flair révèle les cachés.</p></div>
<div class="card"><div class="big" style="font-size:15pt">05</div><h3>Jouable partout</h3><p style="margin:0">Clavier AZERTY/QWERTY et tactile pixel-art, largeur d’écran adaptative, progression sauvegardée.</p></div>
<div class="card g"><div class="big" style="font-size:15pt">06</div><h3>Changer de rythme</h3><p style="margin:0">La conduite du Trafic casse la routine de plateforme : vitesse, klaxon, bosses qui font sauter.</p></div></div></div></div>''')

page(f'''<div class="kick">1.3 · Références</div><h1 style="margin-bottom:4mm">Inspirations et rapprochements</h1>
<div class="cols c2" style="gap:9mm"><div>
<div class="note r"><b>Aucune référence officielle n’est consignée dans le projet.</b> Le dépôt ne cite ni jeu, ni film, ni artiste. Les pistes ci-dessous sont des <u>rapprochements proposés</u> par le directeur artistique pour situer le prototype ; ce ne sont pas des décisions.</div>
<h4>Rapprochements de gameplay {tag('env')}</h4>
{table(['Piste','Ce qu’elle éclaire'],[['Jeux à deux héros asymétriques (<i>Fireboy &amp; Watergirl</i>, <i>The Lost Vikings</i>)','Alternance de personnage, puzzles qui exigent les deux ; ici Harley (petit, flaire, creuse) et Georges (lourd, pousse).'],['Plateformers « confort » (cœurs, checkpoints, pas de game over)','Reprise douce après une chute ou un piège.'],['Courses arcade 2D à défilement (<i>Hill Climb Racing</i>)','Van à suspension, tremplins, bosses qui font sauter.']],['45%','55%'])}
<h4 style="margin-top:4mm">Rapprochements visuels {tag('env')}</h4>
{table(['Piste','Ce qu’elle éclaire'],[['Pixel art « HD » à contours sombres','Détail des sprites, ombrage en 2–3 tons, lumière chaude.'],['Pixel art de simulation rurale','La maison de brique et la palette terre/herbe de la route.'],['Contes forestiers enchantés','Champignons lumineux, runes, lanternes dans la forêt.']],['45%','55%'])}
</div><div><h4>Ce que le projet montre déjà : sa propre identité</h4>
<div class="cols c2" style="gap:3mm">
<div class="frame">{img('forest_bg.jpg',style='width:100%;height:36mm;object-fit:cover')}</div>
<div class="frame">{img('end_trafic.jpg',style='width:100%;height:36mm;object-fit:cover')}</div>
<div class="frame">{img('end_forest.jpg',style='width:100%;height:36mm;object-fit:cover')}</div>
<div class="frame">{img('end_road.jpg',style='width:100%;height:36mm;object-fit:cover')}</div></div>
<p class="cap">Les quatre illustrations pleine page existantes : fond de forêt, fins des niveaux 2, 1 et 3.</p>
<div class="note v" style="margin-top:2mm"><b>À décider :</b> nommer 3 à 5 références (jeux, films, illustrateurs) pour fixer le « ton » de tout nouvel artiste rejoignant le projet.</div></div></div>''')
