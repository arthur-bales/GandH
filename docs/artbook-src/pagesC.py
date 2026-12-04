from lib import *
OK=tag('ok'); ENV=tag('env'); TODO=tag('todo'); CPT=tag('cpt')
def frames(ch,anim,n,h,labels=None,idx=None):
    wmm=19 if ch=='dog' else 15
    out=''
    for i in (idx or range(n)):
        out+=f'<div style="text-align:center">{img(f"{ch}_{anim}_f{i}.png",style=f"width:{wmm}mm",cls="pix")}<div class="cap" style="margin:0;font-family:Pixelify;font-size:6.5pt">{(labels[i] if labels else i+1)}</div></div>'
    return out
def row(ch,anim,n,h,title,sub='',idx=None):
    return f'<div class="stage" style="padding:2mm 3mm 1.2mm;justify-content:flex-start;gap:1mm;position:relative"><div style="position:absolute;left:3mm;top:1.6mm;font-family:Pixelify;font-size:7.5pt;color:var(--gold)">{title} <span style="color:#b9aed6">· {sub or str(n)+" frames"}</span></div><div style="display:flex;gap:1mm;align-items:flex-end;padding-top:4mm">{frames(ch,anim,n,h,idx=idx)}</div></div>'

opener(3,'Personnages','Deux héros inséparables, une armée de manifestants et un van blanc.','end_forest_clean.jpg',['Harley','Georges','Les manifestants','Le Trafic','Relations'],'30% 50%')

# ---------- HARLEY fiche
page(f'''<div class="cols" style="grid-template-columns:92mm 1fr;gap:9mm;height:100%">
<div><div class="kick">3.1 · Personnage jouable</div><h1 style="margin-bottom:3mm">Harley</h1>
<div class="stage" style="height:112mm;flex-direction:column;justify-content:flex-end;position:relative">{img('dog_idle_f0.png',style='height:84mm',cls='pix')}
<div style="position:absolute;left:5mm;top:5mm;color:#fff;font-family:Pixelify;font-size:7.5pt;line-height:1.5"><span style="color:var(--gold)">●</span> Terrier de type Yorkshire</div></div>
<p class="cap">Harley · idle · image du jeu (cellule 264×228 px, ici ×3,6). Couleur d’interface : orange (#FFA53A).</p>
<div class="cols c3" style="gap:2mm"><div class="kpi"><span class="big" style="font-size:16pt">320</span><small>px/s vitesse max</small></div><div class="kpi"><span class="big" style="font-size:16pt">128</span><small>px saut max</small></div><div class="kpi"><span class="big" style="font-size:16pt">3</span><small>cœurs</small></div></div></div>
<div>{table(['Fiche','Description','Statut'],[
['Rôle','Héros jouable. Perdu en forêt au niveau 1 (seul jouable), partenaire de Georges au niveau 2, passager du Trafic au niveau 3. Capacités uniques : <b>flairer, creuser, aboyer, se faufiler</b>.',OK],
['Personnalité','Non écrite. Traits visibles dans le jeu : <b>curieux</b> (le flair), <b>fidèle</b> (cherche son « papa »), <b>vocal</b> (« Wouf ! »), <b>agile et vif</b> (course et saut plus rapides que Georges).',ENV],
['Apparence','Petit terrier de type Yorkshire : tête et pattes dorées, dos et flancs gris-bleu, petites oreilles dressées en V, museau court, queue relevée en panache, grands yeux sombres.',OK],
['Silhouette','Basse et horizontale, queue en point d’exclamation. Boîte de collision 54×50 px. Hauteur visible ≈ 70 px en jeu (échelle ×0,42).',OK],
['Vêtements, accessoires','Collier rouge avec une petite médaille bleutée.',OK],
['Expressions','Disponibles dans les poses : attentive (idle), gueule ouverte (bark), yeux plissés (hurt, creuser), nez au sol (flair), oreilles rabattues (course). <b>Portraits d’expression dédiés : aucun.</b>',tag('env','PARTIEL')],
['Palette','Poil clair #F0B56A · doré #DA9854 · brun #9C623E · ombre #693E30 · dos #4C5469 · contour #161626 (voir p. §pal1§).',OK],
['Poses caractéristiques','Tête haute, oreilles en avant (idle) · museau collé au sol (flair) · bond gueule ouverte (aboiement) · pattes avant projetées (creusement).',OK],
['Relations','<b>Georges</b> : son « papa ». <b>Manifestants</b> : adversaires indirects : Harley aboie juste après chaque coup de klaxon.',ENV]],['15%','72%','13%'])}</div></div>''',key='harley')

page(f'''<div class="kick">3.1 · Character design sheet</div><div style="display:flex;justify-content:space-between;align-items:baseline"><h1 style="margin-bottom:3mm">Harley — planche d’animations</h1><span class="cap">Frames réelles du jeu · ×2 · ordre de lecture gauche → droite</span></div>
<div class="cols" style="grid-template-columns:1fr 1fr;gap:3mm">
<div style="display:flex;flex-direction:column;gap:2.5mm">{row('dog','idle',6,24,'IDLE','6 frames · 5 fps · boucle')}{row('dog','run',6,24,'COURSE','6 frames · 12 fps · boucle')}{row('dog','jump',4,24,'SAUT','4 frames · 12 fps (0-2 utilisées)')}{row('dog','landing',3,24,'RÉCEPTION','3 frames · 14 fps')}{row('dog','fall',2,24,'CHUTE','2 frames · 6 fps')}</div>
<div style="display:flex;flex-direction:column;gap:2.5mm">{row('dog','bark',4,24,'ABOYER','4 frames · 9 fps')}{row('dog','sniff',5,24,'FLAIRER','5 frames · 8 fps')}{row('dog','dig',5,24,'CREUSER','5 frames · 9 fps · séquence 0-1-2-3-2-3-4')}{row('dog','hurt',3,24,'DÉGÂT','3 frames · 10 fps')}{row('dog','interact',4,24,'INTERAGIR','4 frames · 10 fps (repli des actions)')}</div></div>
<div class="note" style="margin-top:3mm"><b>Manquent :</b> mort (le jeu rejoue « dégât » en repli), faufilement dans un terrier, victoire / joie, attente prolongée, passager dans le Trafic (seulement dans les illustrations).</div>''')

# ---------- GEORGES
page(f'''<div class="cols" style="grid-template-columns:92mm 1fr;gap:9mm;height:100%">
<div><div class="kick">3.2 · Personnage jouable</div><h1 style="margin-bottom:3mm">Georges</h1>
<div class="stage" style="height:112mm;align-items:flex-end">{img('human_idle_f0.png',style='height:100mm',cls='pix')}</div>
<p class="cap">Georges · idle · image du jeu (cellule 272×296 px, ici ×3,4). Couleur d’interface : bleu (#4FA3FF).</p>
<div class="cols c3" style="gap:2mm"><div class="kpi"><span class="big" style="font-size:16pt">270</span><small>px/s vitesse max</small></div><div class="kpi"><span class="big" style="font-size:16pt">140</span><small>px saut max</small></div><div class="kpi"><span class="big" style="font-size:16pt">3</span><small>cœurs</small></div></div></div>
<div>{table(['Fiche','Description','Statut'],[
['Rôle','Héros jouable : « papa » de Harley. Attend au bout du niveau 1 (PNJ), joue avec Harley au niveau 2, <b>conduit le Trafic</b> au niveau 3. Capacités : <b>pousser des rochers, actionner des leviers, peser sur une dalle</b>.',OK],
['Personnalité','Non écrite. Trait visible : <b>pragmatique, rassurant</b> (« Bon, cette fois, on rentre à la maison. »). Pas de caractérisation supplémentaire dans le jeu.',ENV],
['Apparence','Homme carré, crâne rasé, lunettes de soleil noires enveloppantes, léger embonpoint, expression calme.',OK],
['Silhouette','Verticale et massive, épaules larges, bras courts. Boîte de collision 48×112 px. Hauteur visible ≈ 120 px (échelle ×0,52) — environ deux fois Harley.',OK],
['Vêtements, accessoires','Chemise à carreaux rouge et noir (buffalo plaid), manches retroussées, jean bleu délavé, chaussures sombres. Sac à dos sur l’illustration de l’écran-titre.',OK],
['Expressions','Impassible derrière les lunettes (idle) ; <b>lunettes retirées, yeux fermés et bouche ouverte</b> quand il est touché ; yeux fermés à la mort (étoiles). Portraits dédiés : aucun.',tag('env','PARTIEL')],
['Palette','Peau #FFB988 · chemise #C51B1F / #5C1120 · jean #5B879C / #395874 · lunettes et chaussures #1E1320.',OK],
['Poses caractéristiques','Poings serrés en course · bras écartés en chute · accroupi à la réception · bras tendu pour interagir · jeté à la renverse (mort).',OK],
['Relations','<b>Harley</b> : son chien, il le retrouve au N1. <b>Manifestants</b> : ils bloquent sa route.',ENV]],['15%','72%','13%'])}</div></div>''',key='georges')

page(f'''<div class="kick">3.2 · Character design sheet</div><div style="display:flex;justify-content:space-between;align-items:baseline"><h1 style="margin-bottom:3mm">Georges — planche d’animations</h1><span class="cap">Frames réelles du jeu · ×2 · ordre de lecture gauche → droite</span></div>
<div class="cols" style="grid-template-columns:1fr 1fr;gap:3mm">
<div style="display:flex;flex-direction:column;gap:2.5mm">{row('human','idle',6,25,'IDLE','6 frames · 5 fps · boucle')}{row('human','run',8,25,'COURSE','8 frames · 14 fps · boucle')}{row('human','jump',4,25,'SAUT','4 frames · 12 fps (0-2 utilisées)')}{row('human','fall',2,25,'CHUTE','2 frames · 6 fps')}</div>
<div style="display:flex;flex-direction:column;gap:2.5mm">{row('human','landing',3,25,'RÉCEPTION','3 frames · 14 fps')}{row('human','hurt',3,25,'DÉGÂT','3 frames · 10 fps')}{row('human','interact',4,25,'INTERAGIR','4 frames · 9 fps (levier, rocher)')}{row('human','death',5,25,'MORT','5 frames · 8 fps · avant réapparition')}</div></div>
<div class="note" style="margin-top:3mm"><b>Manquent :</b> poussée d’un rocher (le jeu réutilise la course à 45 % de vitesse), accroupi / dalle, victoire, conduite (illustration seulement), étreinte (illustration de fin du N1).</div>''')

# ---------- MANIFESTANTS
page(f'''<div class="kick">3.3 · Adversaires</div><h1 style="margin-bottom:3mm">Les manifestants</h1>
<div class="cols" style="grid-template-columns:150mm 1fr;gap:8mm">
<div style="min-width:0"><div class="stage" style="height:66mm;gap:3mm">
<div style="text-align:center">{img('villain_sign_tall.png',style='height:52mm',cls='pix')}<div class="cap" style="font-family:Pixelify;margin:0">sign_tall</div></div>
<div style="text-align:center">{img('villain_shout.png',style='height:52mm',cls='pix')}<div class="cap" style="font-family:Pixelify;margin:0">shout</div></div>
<div style="text-align:center">{img('villain_push.png',style='height:52mm',cls='pix')}<div class="cap" style="font-family:Pixelify;margin:0">push</div></div>
<div style="text-align:center">{img('villain_sign_small.png',style='height:52mm',cls='pix')}<div class="cap" style="font-family:Pixelify;margin:0">sign_small</div></div></div>
<p class="cap">Les 4 poses disponibles (une seule planche : 872×300 px, cellule 218×300 px). Pas d’animation d’impact ni de chute : le jeu utilise un repli (éjection en rotation, étoile « POW ! », particules).</p>
<div class="note r" style="margin-top:3mm"><b>Point d’attention éditorial.</b> Les pancartes portent des textes réels, dont une mention d’un parti politique français (« POUR UNE SIXIÈME RÉPUBLIQUE LFI »), « À BAS L’OPPRESSION » et « RAMONES » (groupe de musique). Le jeu les présente comme des adversaires à renverser. <b>Décision à prendre</b> : conserver, neutraliser ou inventer des slogans fictifs (impact possible sur la publication, la classification d’âge et la réception).</div></div>
<div>{table(['Fiche','Description','Statut'],[
['Nom','« Manifestants » dans le code ; « méchants » dans le README. Nom en jeu : <b>à définir</b>.',tag('todo','À NOMMER')],
['Rôle','Obstacle du niveau 3 : <b>25</b> manifestants à renverser avec le van. Ils bloquent la route, certains marchent.',OK],
['Personnalité','Hargneux : bras levé, bouche criante ou pancarte brandie. Pas de dialogue.',OK],
['Apparence','Crête verte, veste de cuir noire ornée de badges (symbole anarchiste, patches), t-shirt gris, jean déchiré, grosses bottes noires. Cartons sous le bras.',OK],
['Silhouette','Grand et anguleux, crête en pointe, pancarte au-dessus de la tête.',OK],
['Expressions','Colère (sourcils froncés), cri (bouche ouverte), mine renfrognée. ',OK],
['Palette','Crête #669E52 · cuir #2F2C38 · jean #535E56 · peau #F2A577 · carton #E1C6AE.',OK],
['Animations','<b>4 poses fixes.</b> Marche = alternance « shout / push » (4 fps). Jamais en miroir.',tag('env','PARTIEL')],
['Variantes','Un seul modèle. Aucune variante de visage, genre ou tenue.',TODO]],['15%','71%','14%'])}</div></div>''',key='villains')

page(f'''<div class="kick">3.4 · Véhicule</div><h1 style="margin-bottom:3mm">Le Trafic</h1>
<div class="cols" style="grid-template-columns:1.25fr 1fr;gap:8mm">
<div><div class="stage" style="height:92mm;background:linear-gradient(#8fd0e6,#cfe9d4)">{img('trafic.png',style='width:150mm',cls='pix')}</div>
<p class="cap">Sprite du Trafic — 640×303 px (échelle de jeu 0,5). Ses roues, sa suspension et ses effets sont animés par le code.</p>
<div class="cols c2" style="gap:3mm;margin-top:2mm"><div class="frame">{img('end_trafic.jpg',style='width:100%;height:40mm;object-fit:cover')}</div><div class="frame">{img('r3_1.jpg',style='width:100%;height:40mm;object-fit:cover;object-position:50% 80%')}</div></div></div>
<div>{table(['Fiche','Description','Statut'],[
['Rôle','Objectif du niveau 2, puis véhicule jouable du niveau 3 : Georges conduit, Harley est passager (illustration de fin).',OK],
['Apparence','Fourgon utilitaire blanc, deux portes latérales, vitre latérale, bandeau de logo bleu-blanc-rouge stylisé sur le flanc. Phares ronds, pare-chocs noir.',OK],
['Silhouette','Long et bas, capot incliné (≈ 290×120 px de hitbox).',OK],
['Animations','Rotation et rebond des roues, suspension, saut sur les bosses, éjection d’étincelles ; démarrage depuis la forêt (N2). Aucune planche d’animation dédiée.',tag('env','CODE')],
['Palette','Carrosserie #F0F1F1 / #BEBEBE · vitres #5B5E66 · pneus #231E25.',OK],
['Point d’attention','L’illustration du niveau 2 montre un <b>logo constructeur réel</b> sur la calandre : à neutraliser ou à valider (droits).',tag('todo','À DÉCIDER')]],['17%','69%','14%'])}</div></div>''')

page(f'''<div class="kick">3.5 · Relations</div><h1 style="margin-bottom:4mm">Qui fait quoi, avec qui</h1>
<div class="cols" style="grid-template-columns:1.1fr 1fr;gap:9mm">
<div><div style="position:relative;height:118mm;background:linear-gradient(#3b3158,#2b2340);border-radius:2mm">
<svg viewBox="0 0 400 300" style="position:absolute;inset:0;width:100%;height:100%"><g stroke="#ffd166" stroke-width="2.5" fill="none"><path d="M120 130 Q200 90 280 130" stroke-dasharray="0"/><path d="M110 180 Q170 250 200 235" stroke="#9ad1ff"/><path d="M290 180 Q230 250 200 235" stroke="#9ad1ff"/><path d="M200 70 L130 120" stroke="#c51b1f"/><path d="M200 70 L270 120" stroke="#c51b1f"/></g>
<text x="200" y="102" text-anchor="middle" fill="#ffd166" font-family="Inter" font-size="10" font-weight="700">« papa » · « Wouf ! »</text>
<text x="200" y="262" text-anchor="middle" fill="#9ad1ff" font-family="Inter" font-size="10" font-weight="700">conducteur · passager</text>
<text x="300" y="62" text-anchor="middle" fill="#ff8a95" font-family="Inter" font-size="10" font-weight="700">bloquent la route</text></svg>
<div style="position:absolute;left:10mm;top:42mm">{img('human_idle_f0.png',style='height:46mm',cls='pix')}</div>
<div style="position:absolute;right:12mm;top:58mm">{img('dog_idle_f0.png',style='height:30mm',cls='pix')}</div>
<div style="position:absolute;left:50%;transform:translateX(-50%);top:4mm">{img('villain_sign_tall.png',style='height:28mm',cls='pix')}</div>
<div style="position:absolute;left:50%;transform:translateX(-50%);bottom:3mm">{img('trafic.png',style='height:30mm',cls='pix')}</div></div>
<p class="cap">Schéma relationnel ({CPT}) construit à partir des interactions du prototype.</p></div>
<div>{table(['Relation','Nature','Où on la voit'],[
['Georges ↔ Harley','Maître et chien ; coopération obligatoire au N2 (aucun des deux ne passe seul) ; duo à l’écran-titre.','Fin N1, N2, N3'],
['Harley → Georges','Harley doit retrouver Georges ; le TAB bascule le contrôle de l’un à l’autre.','N1 (but), N2 (mécanique)'],
['Georges + Harley → Trafic','Georges conduit, Harley est à ses côtés. Le klaxon (Georges) fait sauter les manifestants.','N2 (arrivée), N3'],
['Manifestants → duo','Obstacles ; ils crient, poussent. Le duo les éjecte de façon comique.','N3'],
['Manifestants ↔ Georges','Fin N3 : manifestants à terre, Georges console Harley sur un trottoir.','Illustration de fin N3']],['28%','50%','22%'])}
<div class="note v" style="margin-top:3mm"><b>À concevoir :</b> histoire commune des personnages, famille / voisinage, rôle éventuel de PNJ secondaires (aucun n’existe), mentors, antagonistes autres que les manifestants.</div></div></div>''')
