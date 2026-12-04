from lib import *
L=json.load(open('levels.json'))
OK=tag('ok'); ENV=tag('env'); TODO=tag('todo'); CPT=tag('cpt')
opener(5,'Conception des niveaux','Trois niveaux jouables : se retrouver, coopérer, rentrer.','end_trafic.jpg',['Niveau 1 — Perdu dans la forêt','Niveau 2 — Retrouver le Trafic','Niveau 3 — Sur la route du retour','Suite du jeu'],'50% 40%')

def lg(svg,label): return f'<span style="display:inline-flex;align-items:center;gap:1.2mm;margin-right:4mm;font-size:7pt;white-space:nowrap"><svg viewBox="0 0 60 50" style="width:6mm;height:5mm">{svg}</svg>{label}</span>'
LEGEND=''.join([
 lg('<circle cx="30" cy="25" r="17" fill="#ffd166" stroke="#7a5600" stroke-width="5"/>','Biscuit'),
 lg('<circle cx="30" cy="25" r="17" fill="none" stroke="#c9a227" stroke-width="6" stroke-dasharray="7 6"/>','Biscuit caché (flair)'),
 lg('<path d="M3 45 L18 5 L30 45 L42 5 L57 45Z" fill="#c51b1f" stroke="#1a1428" stroke-width="4"/>','Piège à loup'),
 lg('<line x1="20" y1="48" x2="20" y2="4" stroke="#1a1428" stroke-width="6"/><path d="M20 4 L56 16 L20 28Z" fill="#7dff9b" stroke="#1a1428" stroke-width="4"/>','Checkpoint'),
 lg('<ellipse cx="30" cy="30" rx="26" ry="10" fill="#3a2414" stroke="#ffd166" stroke-width="5"/>','Terre à creuser'),
 lg('<path d="M12 48 L12 14 Q30 -4 48 14 L48 48Z" fill="#5c9eaf" stroke="#1a1428" stroke-width="4"/>','Pierre runique'),
 lg('<rect x="14" y="2" width="32" height="46" fill="#a55cd8" fill-opacity=".55" stroke="#e5c8ff" stroke-width="5"/>','Porte / bloc'),
 lg('<path d="M5 45 Q30 -8 55 45Z" fill="#ff7ad9" stroke="#1a1428" stroke-width="5"/>','Tremplin'),
 lg('<rect x="3" y="12" width="54" height="26" fill="#1a1428" stroke="#ffa53a" stroke-width="5" stroke-dasharray="8 6"/>','Terrier (Harley)'),
 lg('<rect x="8" y="8" width="40" height="40" fill="#b9b2a0" stroke="#1a1428" stroke-width="5"/>','Rocher'),
 lg('<line x1="10" y1="40" x2="42" y2="6" stroke="#ff7a59" stroke-width="9" stroke-linecap="round"/><rect x="4" y="38" width="40" height="10" fill="#444"/>','Levier'),
 lg('<rect x="4" y="30" width="52" height="14" rx="4" fill="#4fa3ff" stroke="#1a1428" stroke-width="4"/>','Dalle à pression'),
 lg('<rect x="3" y="14" width="54" height="22" rx="8" fill="#b07a4a" stroke="#1a1428" stroke-width="4"/>','Rondin mobile'),
 lg('<rect x="3" y="8" width="54" height="34" fill="#7dff9b" fill-opacity=".25" stroke="#7dff9b" stroke-width="5" stroke-dasharray="10 6"/>','Zone d’arrivée'),
 lg('<circle cx="30" cy="25" r="20" fill="#ffa53a" stroke="#fff" stroke-width="5"/><circle cx="30" cy="25" r="0"/>','Harley (départ)'),
 lg('<circle cx="30" cy="25" r="20" fill="#4fa3ff" stroke="#fff" stroke-width="5"/>','Georges (départ)'),
])
SEC=[(0,1570,'A','#ffffff'),(1570,3520,'B','#ffd166'),(3520,4800,'C','#7aceeb'),(4800,5600,'D','#ff7a59'),(5600,7680,'E','#7dff9b')]
def mapblock(lvk,sections,ann,ymin=330,mid=None):
    lv=L['LEVELS'][lvk]; W=lv['width']; m=mid or W//2
    a=level_svg(lv,0,m,ann,sections,ymin=ymin); b=level_svg(lv,m,W,ann,sections,ymin=ymin)
    return f'<div style="display:flex;flex-direction:column;gap:2mm">{a}{b}</div>'

# ---------------- LEVEL 1
F1ANN=[(1300,780,'1'),(2000,780,'2'),(2400,780,'3'),(2650,520,'4'),(3904,560,'5'),(4420,730,'6'),(5000,740,'7'),(6930,500,'8'),(7290,610,'9')]
page(f'''<div class="cols" style="grid-template-columns:105mm 1fr;gap:8mm;height:100%">
<div><div class="kick">5.1 · Niveau 1</div><h1 style="margin-bottom:3mm">Perdu dans<br>la forêt</h1>
<div class="frame">{img('c_f1_0.jpg',style='width:100%;height:58mm;object-fit:cover')}</div><p class="cap">Début du niveau (capture du jeu).</p>
<div class="cols c3" style="gap:2mm;margin-top:2mm"><div class="kpi"><span class="big" style="font-size:15pt">7 680</span><small>px de long</small></div><div class="kpi"><span class="big" style="font-size:15pt">21</span><small>biscuits</small></div><div class="kpi"><span class="big" style="font-size:15pt">4</span><small>checkpoints</small></div></div>
<div class="frame" style="margin-top:3mm">{img('end_forest.jpg',style='width:100%;height:33mm;object-fit:cover;object-position:50% 70%')}</div><p class="cap">Écran de fin : « Harley a retrouvé son papa ! »</p></div>
<div>{table(['Rubrique','Contenu'],[
['Contexte narratif','Harley s’est perdu dans la forêt. Intro : « Harley s’est perdu dans la forêt… Suis la piste des biscuits pour retrouver Georges ! »'],
['Objectif','Atteindre la zone d’arrivée où Georges l’attend.'],
['Personnages','<b>Harley</b> seul jouable (le bouton de changement est masqué). <b>Georges</b> : PNJ immobile en fin de niveau (x ≈ 7 440, tourné vers la gauche).'],
['Environnement','Forêt crépusculaire (voir 4.1).'],
['Déroulement','Cinq zones : <b>A</b> courir et sauter, flairer · <b>B</b> pièges à loup, creuser, champignon vers une corniche · <b>C</b> terrier sous une falaise, pierre runique et porte · <b>D</b> gouffre franchi sur deux rondins qui dérivent · <b>E</b> îlots, dernier piège, champignon bonus, retrouvailles.'],
['Obstacles','Fosse (x 1408–1568), 2 pièges à loup, falaises hautes (jusqu’à 520 px), gouffre de 800 px (x 4800–5600).'],
['Ennemis','Aucun. Le danger vient du terrain.'],
['Interactions','8 panneaux · flair (2 biscuits cachés) · creusement (1) · 2 champignons-tremplins · 1 terrier · 1 pierre runique → 1 porte · 2 rondins mobiles · 4 lanternes (checkpoints).'],
['Événements','Carte d’intro au démarrage ; écran de fin illustré « Retrouvailles ! ».'],
['Victoire','Entrer dans la zone d’arrivée (Georges). Résultat enregistré : biscuits et temps.'],
['Échec','Pas de game over : −1 cœur (piège, fosse) ; à 0 cœur → animation de dégât puis réapparition au dernier checkpoint avec 3 cœurs.'],
['Transition','L’écran de fin débloque le niveau 2 (« forest2 »).']],['17%','83%'])}</div></div>''',key='n1')

page(f'''<div style="display:flex;justify-content:space-between;align-items:baseline"><div class="kick">5.1 · Niveau 1 — Plan</div><span class="cap">Carte générée à partir des données exactes du niveau (x en px, la moitié gauche en haut, la moitié droite en dessous)</span></div>
{mapblock('forest1',SEC,F1ANN)}
<div style="margin:2.5mm 0">{LEGEND}</div>
<div class="cols c3" style="gap:5mm;font-size:8pt"><div><ol style="padding-left:4mm"><li><b>Flair</b> (R) : biscuit caché en x 1 300.</li><li><b>Pièges à loup</b> : sauter par-dessus (x 1 984).</li><li><b>Creuser</b> (E) : biscuit enterré.</li></ol></div><div><ol start="4" style="padding-left:4mm"><li><b>Champignon</b> : rebondir vers la corniche (320 px).</li><li><b>Terrier</b> : Harley se glisse sous la falaise.</li><li><b>Aboyer</b> (B) devant la pierre runique : la porte s’ouvre.</li></ol></div><div><ol start="7" style="padding-left:4mm"><li><b>Deux rondins</b> dérivent au-dessus du gouffre.</li><li><b>Champignon bonus</b> (470 px) : biscuit en hauteur.</li><li><b>Georges</b> : zone d’arrivée.</li></ol></div></div>''')

def story(shots,cols=3):
    return '<div class="cols c%d" style="gap:3mm">'%cols+''.join(f'<div><div class="frame">{img(f+".jpg",style="width:100%;aspect-ratio:16/9;object-fit:cover")}</div><p class="cap"><b>{t}</b> {d}</p></div>' for f,t,d in shots)+'</div>'
page(f'''<div class="kick">5.1 · Niveau 1 — Storyboard</div><h1 style="margin-bottom:3mm">Le parcours en six images</h1>
{story([('c_f1_1','A→B · Pièges','« Attention aux pièges à loup : saute par-dessus ! » Lanterne = checkpoint.'),('c_f1_2','B · Champignon','« Trop haut ! Rebondis sur le champignon. » Le halo signale l’objet utile.'),('c_f1_3','C · Terrier','« Harley est assez petit pour s’y faufiler. »'),('c_f1_4','C · Pierre runique','« B : aboyer pour la réveiller » — la porte apparaît à droite.'),('c_f1_6','E · Îlots','Plateformes flottantes, coffre décoratif, biscuits en arc.'),('c_f1_7','E · Retrouvailles','« On entend quelqu’un… Ce serait Georges ? »')])}
<div class="note" style="margin-top:3mm"><b>Rythme prévu par les données :</b> un nouveau mécanisme à chaque zone (flair, creuser, tremplin, terrier, aboiement), toujours annoncé par un panneau juste avant. Le gouffre final réutilise uniquement le saut.</div>''')

# ---------------- LEVEL 2
SEC2=[(0,1700,'1','#ffffff'),(1700,2750,'2','#ffd166'),(2750,4600,'3','#7aceeb'),(4600,6900,'4','#ff7a59'),(6900,7800,'5','#c58aff'),(7800,9600,'6','#7dff9b')]
F2ANN=[(1000,730,'1'),(2044,560,'2'),(2300,730,'3'),(3000,640,'4'),(3470,610,'5'),(4100,700,'6'),(5560,540,'7'),(7070,730,'8'),(7340,560,'9'),(8900,560,'10')]
page(f'''<div class="cols" style="grid-template-columns:105mm 1fr;gap:8mm;height:100%">
<div><div class="kick">5.2 · Niveau 2</div><h1 style="margin-bottom:3mm">Retrouver<br>le Trafic</h1>
<div class="frame">{img('c_f2_6.jpg',style='width:100%;height:58mm;object-fit:cover')}</div><p class="cap">Arrivée au Trafic (capture du jeu).</p>
<div class="cols c3" style="gap:2mm;margin-top:2mm"><div class="kpi"><span class="big" style="font-size:15pt">9 600</span><small>px de long</small></div><div class="kpi"><span class="big" style="font-size:15pt">27</span><small>biscuits</small></div><div class="kpi"><span class="big" style="font-size:15pt">6</span><small>checkpoints</small></div></div>
<div class="frame" style="margin-top:3mm">{img('end_trafic.jpg',style='width:100%;height:33mm;object-fit:cover;object-position:50% 40%')}</div><p class="cap">Écran de fin : « Enfin ! On peut rentrer ! »</p></div>
<div>{table(['Rubrique','Contenu'],[
['Contexte narratif','Retrouvés, Georges et Harley doivent rejoindre le Trafic. Intro : « On doit retrouver le Trafic. Il doit être quelque part à la sortie de la forêt ! »'],
['Objectif','Amener <b>les deux</b> personnages dans la zone d’arrivée devant le Trafic (680 px de large).'],
['Personnages','Georges et Harley, jouables (TAB ou bouton CHANGER). Départ avec Georges.'],
['Environnement','Forêt qui s’éclaircit vers la sortie : rayons de soleil, arbres plus rares.'],
['Déroulement','<b>1</b> départ, essai du changement · <b>2</b> mur de rochers : Harley rampe, aboie, les rochers se lèvent pour Georges · <b>3</b> Georges pousse un bloc, tire un levier : un tronc dérive sur le gouffre · <b>4</b> pièges, falaise à deux chemins, îlots, champignon · <b>5</b> dernier puzzle : dalle + trappe + pierre runique · <b>6</b> sortie de forêt et Trafic.'],
['Obstacles','Gouffre de 800 px (x 3 800–4 600), 3 pièges à loup, murs de rochers, falaises.'],
['Ennemis','Aucun.'],
['Interactions','19 bulles d’indice contextuelles · 3 terriers · 2 pierres runiques · 3 portes/blocs · 2 rochers à pousser · 1 levier · 1 dalle à pression · 1 tremplin · 1 plateforme mobile · 3 biscuits cachés · 1 zone de creusement.'],
['Événements','Carte d’intro ; pastille « Il manque Harley ! » si les deux ne sont pas ensemble à l’arrivée ; départ du van (son moteur) ; écran de fin.'],
['Victoire','Les deux personnages dans la zone ; le Trafic repart avec eux.'],
['Échec','Comme au niveau 1 (3 cœurs par personnage, checkpoint par personnage).'],
['Transition','Débloque le niveau 3 (« road3 »).']],['17%','83%'])}</div></div>''',key='n2')

page(f'''<div style="display:flex;justify-content:space-between;align-items:baseline"><div class="kick">5.2 · Niveau 2 — Plan</div><span class="cap">Carte générée à partir des données exactes du niveau · moitié gauche en haut</span></div>
{mapblock('forest2',SEC2,F2ANN,ymin=290)}
<div style="margin:2.5mm 0">{LEGEND}</div>
<div class="cols c3" style="gap:5mm;font-size:8pt"><div><ol style="padding-left:4mm"><li><b>Duo</b> : flairer le biscuit caché, essayer TAB.</li><li><b>Terrier</b> : seul Harley passe sous le mur.</li><li><b>Pierre runique</b> : l’aboiement lève les rochers ; Harley va chercher Georges.</li></ol></div><div><ol start="4" style="padding-left:4mm"><li><b>Rocher</b> : Georges le pousse vers le rebord.</li><li><b>Levier</b> : le tronc se met à dériver.</li><li><b>Traversée</b> : les deux doivent monter sur le tronc.</li></ol></div><div><ol start="7" style="padding-left:4mm"><li><b>Falaise à deux chemins</b> : rocher (Georges) ou terrier (Harley).</li><li><b>Dalle</b> : Georges la tient pendant que Harley passe.</li><li><b>Terrier + pierre</b> : Harley aboie pour libérer Georges.</li><li><b>Trafic</b> : zone d’arrivée.</li></ol></div></div>''')

page(f'''<div class="kick">5.2 · Niveau 2 — Storyboard</div><h1 style="margin-bottom:3mm">Une coopération en six images</h1>
{story([('c_f2_0','Départ','Georges et Harley ensemble ; bulle d’aide du changement de personnage.'),('c_f2_1','Mur de rochers','Harley passe sous le mur, l’aboiement fait lever les rochers.'),('c_f2_2','Levier','Georges tire le levier depuis le rebord ; le tronc part à la dérive.'),('c_f2_3','« N’oublie pas ton copain »','Indice qui rappelle de ramener l’autre personnage.'),('c_f2_5','Dernier puzzle','Georges tient la dalle, Harley va aboyer.'),('c_f2_6','Le Trafic','Arrivée : il faut que les deux montent.')])}
<div class="note" style="margin-top:3mm"><b>Principe de conception visible dans les données :</b> chaque section propose une bulle d’indice pour chaque personnage (« Trop étroit pour Georges… Essaie avec Harley ! »). Les bulles se désactivent quand l’action est accomplie.</div>''')

# ---------------- LEVEL 3
R=L['DRIVING_LEVELS']['road3']
def sc(x,y,inner,K=2.3): return f'<g transform="translate({x},{y}) scale({K}) translate({-x},{-y})">{inner}</g>'
def drive_svg(x0,x1,wmm=269):
    W=x1-x0; H=330
    s=[f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x0} 0 {W} {H}" style="width:{wmm}mm;height:{wmm*H/W:.1f}mm;display:block;border-radius:2mm" preserveAspectRatio="none"><rect x="{x0}" y="0" width="{W}" height="{H}" fill="#74bcd1"/><rect x="{x0}" y="120" width="{W}" height="130" fill="#5f8269"/>']
    secs=[(0,2100,'1 · départ','#fff'),(2100,5000,'2 · premiers manifestants','#ffd166'),(5000,11800,'3 · la route se complique','#ff7a59'),(11800,17600,'4 · dernière ligne droite','#c58aff'),(17600,19800,'5 · arrivée','#7dff9b')]
    for a,b,lab,col in secs:
        if b<x0 or a>x1: continue
        a2=max(a,x0);b2=min(b,x1)
        s.append(f'<rect x="{a2}" y="0" width="{b2-a2}" height="46" fill="{col}" opacity=".9"/><text x="{a2+30}" y="34" font-family="Pixelify" font-size="32" fill="#1a1428">{lab}</text><line x1="{a2}" y1="0" x2="{a2}" y2="{H}" stroke="#fff" stroke-dasharray="14 12" stroke-width="4" opacity=".6"/>')
    for z in R['speedZones']:
        if z['x1']<x0 or z['x0']>x1: continue
        s.append(f'<rect x="{z["x0"]}" y="50" width="{z["x1"]-z["x0"]}" height="240" fill="#ffd166" opacity=".35"/><text x="{z["x0"]+40}" y="84" font-family="Pixelify" font-size="30" fill="#1a1428">RADAR · {z["limit"]} km/h · amende {z["fine"]} biscuits</text>')
    s.append(f'<rect x="{x0}" y="250" width="{W}" height="50" fill="#4c4e55"/><line x1="{x0}" y1="275" x2="{x1}" y2="275" stroke="#f6d259" stroke-width="5" stroke-dasharray="60 40"/>')
    for x in range((x0//500)*500,x1+1,500):
        if x>=x0: s.append(f'<line x1="{x}" y1="300" x2="{x}" y2="314" stroke="#1a1428" stroke-width="4"/><text x="{x+8}" y="326" font-family="Inter" font-size="24" fill="#1a1428">{x}</text>')
    for bx in R['bumps']:
        if x0<=bx<=x1: s.append(f'<path d="M{bx-150} 250 Q{bx} 130 {bx+150} 250Z" fill="#4c4e55" stroke="#1a1428" stroke-width="4"/><text x="{bx}" y="118" text-anchor="middle" font-family="Pixelify" font-size="30" fill="#1a1428">bosse</text>')
    for ln in R['lines']:
        if x0<=ln<=x1: s.append(f'<rect x="{ln-14}" y="205" width="28" height="95" fill="#fff" stroke="#1a1428" stroke-width="4"/><text x="{ln}" y="196" text-anchor="middle" font-family="Pixelify" font-size="26" fill="#1a1428">{"départ" if ln==R["lines"][0] else "arrivée"}</text>')
    for h in R['hints']:
        if x0<=h['x']<=x1: s.append(f'<line x1="{h["x"]}" y1="50" x2="{h["x"]}" y2="150" stroke="#fff" stroke-width="4"/>'+sc(h["x"],130,f'<rect x="{h["x"]}" y="100" width="{len(h["text"])*10.5+14}" height="26" fill="#fff3c4" stroke="#1a1428" stroke-width="2"/><text x="{h["x"]+7}" y="119" font-family="Inter" font-weight="700" font-size="15" fill="#1a1428">{h["text"]}</text>',1.7))
    for b in R['biscuits']:
        if x0<=b['x']<=x1:
            y=250-b.get('h',0)*0.5-b.get('lift',0)*0.28
            s.append(sc(b["x"],y,f'<circle cx="{b["x"]}" cy="{y}" r="9" fill="#ffd166" stroke="#7a5600" stroke-width="2.5"/>',2.2))
    for e in R['enemies']:
        if not(x0<=e['x']<=x1): continue
        x=e['x']; k=e['kind']
        col={'static':'#c51b1f','pacer':'#ff9b3a','marcher':'#9a5cd8'}[k]
        body=f'<circle cx="{x}" cy="219" r="9" fill="{col}" stroke="#1a1428" stroke-width="2.5"/><rect x="{x-8}" y="228" width="16" height="22" fill="{col}" stroke="#1a1428" stroke-width="2.5"/>'
        s.append(sc(x,250,body,2.3))
        if k=='pacer':
            r=e.get("range",150); s.append(f'<path d="M{x-r} 190 L{x+r} 190" stroke="{col}" stroke-width="7"/><path d="M{x-r} 190 l24 -13 v26z M{x+r} 190 l-24 -13 v26z" fill="{col}"/>')
        if k=='marcher': s.append(f'<path d="M{x} 190 L{x+170} 190" stroke="{col}" stroke-width="7"/><path d="M{x+170} 190 l-24 -13 v26z" fill="{col}"/>')
    hx=R['house']['x']
    if x0<=hx<=x1+300: s.append(f'<rect x="{hx-110}" y="150" width="220" height="100" fill="#9b5a40" stroke="#1a1428" stroke-width="4"/><path d="M{hx-130} 150 L{hx} 85 L{hx+130} 150Z" fill="#733b37" stroke="#1a1428" stroke-width="4"/>')
    s.append('</svg>')
    return ''.join(s)
D_LEG=''.join([lg('<circle cx="30" cy="12" r="8" fill="#c51b1f" stroke="#1a1428" stroke-width="3"/><rect x="21" y="22" width="18" height="24" fill="#c51b1f" stroke="#1a1428" stroke-width="3"/>','Manifestant fixe (18)'),
 lg('<circle cx="30" cy="12" r="8" fill="#ff9b3a" stroke="#1a1428" stroke-width="3"/><rect x="21" y="22" width="18" height="24" fill="#ff9b3a" stroke="#1a1428" stroke-width="3"/>','« Pacer » : va-et-vient (3)'),
 lg('<circle cx="30" cy="12" r="8" fill="#9a5cd8" stroke="#1a1428" stroke-width="3"/><rect x="21" y="22" width="18" height="24" fill="#9a5cd8" stroke="#1a1428" stroke-width="3"/>','« Marcher » : avance (4)'),
 lg('<circle cx="30" cy="25" r="17" fill="#ffd166" stroke="#7a5600" stroke-width="5"/>','Biscuit (34)'),
 lg('<path d="M3 45 Q30 -8 57 45Z" fill="#4c4e55" stroke="#1a1428" stroke-width="5"/>','Bosse / tremplin (3)'),
 lg('<rect x="3" y="8" width="54" height="34" fill="#ffd166" fill-opacity=".5" stroke="#c9a227" stroke-width="4"/>','Zone radar 60 km/h')])
page(f'''<div class="cols" style="grid-template-columns:105mm 1fr;gap:8mm;height:100%">
<div><div class="kick">5.3 · Niveau 3</div><h1 style="margin-bottom:3mm">Sur la route<br>du retour</h1>
<div class="frame">{img('r3_2.jpg',style='width:100%;height:58mm;object-fit:cover')}</div><p class="cap">Un manifestant éjecté, étoile « POW ! BOING ! » (capture du jeu).</p>
<div class="cols c3" style="gap:2mm;margin-top:2mm"><div class="kpi"><span class="big" style="font-size:15pt">19 800</span><small>px de route</small></div><div class="kpi"><span class="big" style="font-size:15pt">34</span><small>biscuits</small></div><div class="kpi"><span class="big" style="font-size:15pt">25</span><small>manifestants</small></div></div>
<div class="frame" style="margin-top:3mm">{img('end_road.jpg',style='width:100%;height:33mm;object-fit:cover;object-position:50% 50%')}</div><p class="cap">Écran de fin : « Enfin à la maison ! »</p></div>
<div>{table(['Rubrique','Contenu'],[
['Contexte narratif','Georges et Harley rentrent en Trafic ; des manifestants bloquent la route. Dialogue : « Bon, cette fois, on rentre à la maison. » — « Wouf ! »'],
['Objectif','Rouler jusqu’à la maison en renversant les manifestants, en ramassant des biscuits.'],
['Personnages','Georges (conduite) et Harley (passager) dans le Trafic ; 25 manifestants.'],
['Environnement','Route de campagne (voir 4.5), puis la maison.'],
['Déroulement','<b>1</b> départ, dialogue, route calme · <b>2</b> premiers manifestants, un à la fois · <b>3</b> groupes, un marcheur, radar 60 km/h, deux bosses · <b>4</b> dernière ligne droite, marcheurs, groupes denses, 3e bosse · <b>5</b> arrivée automatique devant la maison.'],
['Obstacles','Manifestants fixes, « pacers » (va-et-vient), « marchers » (avancent) ; 3 bosses ; radar (60 km/h).'],
['Ennemis','18 fixes (seuls ou en groupes de 2 à 4), 3 pacers, 4 marchers.'],
['Interactions','Accélérer, freiner, klaxonner (fait sauter et fige le manifestant devant). Un manifestant n’est renversé qu’au-dessus de ≈ 30 km/h ; en dessous, le van rebondit (« Trop lent ! »).'],
['Événements','4 bulles d’annonce (« Dégage la route ! », « La route se complique… », « Radar : 60 km/h maximum ! », « Dernière ligne droite ! »), flash du radar, arrivée automatique.'],
['Victoire','Atteindre la maison. Score : biscuits, manifestants renversés, temps.'],
['Échec','Aucun échec dur : le radar coûte 2 biscuits ; les biscuits perdus ne se reprennent pas.'],
['Transition','Débloque « level4 » — <b>niveau non créé</b>.']],['17%','83%'])}</div></div>''',key='n3')

page(f'''<div style="display:flex;justify-content:space-between;align-items:baseline"><div class="kick">5.3 · Niveau 3 — Plan de la route</div><span class="cap">Carte générée depuis les données du niveau · 5 bandes de 3 960 px, de haut en bas</span></div>
<div style="display:flex;flex-direction:column;gap:2mm">{drive_svg(0,3960)}{drive_svg(3960,7920)}{drive_svg(7920,11880)}{drive_svg(11880,15840)}{drive_svg(15840,19800)}</div>
<div style="margin:2.5mm 0">{D_LEG}</div>
<div class="cols c3" style="gap:5mm;font-size:8pt"><div><h4>Courbe de difficulté</h4><p>De 3 manifestants isolés (section 2) à des groupes de 4 + un marcheur (section 4). Le radar de la section 3 introduit un choix : <i>aller vite pour renverser</i> ou <i>ralentir pour garder les biscuits</i>.</p></div><div><h4>Biscuits en arc</h4><p>Après chaque bosse, 4 biscuits dessinent la trajectoire du saut du van : ils ne sont pris que si on aborde la bosse à vitesse élevée.</p></div><div><h4>Hors données</h4><p>Pas de manche chronométrée, pas de classement, pas de dégâts au van : la conduite est une expérience « sans échec ».</p></div></div>''')

page(f'''<div class="kick">5.3 · Niveau 3 — Storyboard</div><h1 style="margin-bottom:3mm">La route en six images</h1>
{story([('r3_0','Départ','Ligne de départ en damier, bulle de contrôles, premiers biscuits.'),('r3_1','Premier manifestant','« Dégage la route ! » — le van arrive à pleine vitesse sur le premier manifestant.'),('r3_2','Impact','Étoile « POW ! BOING ! », manifestant éjecté en rotation.'),('c_r3_bump','Bosse','Panneau de danger puis tremplin ; les biscuits suivent l’arc de saut.'),('title','Écran-titre','Choix Niveau 1 / 2 / 3 ; JOUER reprend au dernier niveau débloqué.'),('pause','Menu pause','Reprendre, recommencer, son, voir les animations, menu principal, plein écran.')])}
<div class="note" style="margin-top:3mm"><b>Remarque de test :</b> Chromium en mode headless tourne au ralenti ; les captures de la conduite ont été prises au démarrage, les valeurs de vitesse affichées sont donc indicatives.</div>''')

page(f'''<div class="kick">5.4 · Suite du jeu</div><h1 style="margin-bottom:4mm">Ce qui n’existe pas encore</h1>
<div class="cols c2" style="gap:8mm"><div><div class="card" style="margin-bottom:4mm"><h3>Niveau 4 — « level4 » {TODO}</h3><p>Le code débloque ce niveau à la fin du niveau 3, mais <b>aucune donnée de niveau n’existe</b>. Aucun nom, objectif, décor ni mécanique n’a été décidé. Seul indice : l’illustration de fin du niveau 3 montre une rue urbaine au crépuscule.</p></div>
<div class="card g"><h3>Niveau de test {OK}</h3><p>« testLevel » (6 600 px) : un niveau technique qui réunit toutes les mécaniques (caisse, levier, tunnel, creusement, cloche, plateforme mobile). Accessible avec <span class="pxlabel">?level=test</span>. Il n’est pas destiné aux joueurs et sert de banc de test.</p></div></div>
<div><h4>Fiche à remplir pour tout nouveau niveau {CPT}</h4>
{table(['Champ','À définir'],[['Numéro et nom',''],['Contexte narratif et dialogue d’intro',''],['Objectif principal',''],['Personnages jouables / PNJ',''],['Environnement (palette, décors, éclairage)',''],['Mécaniques introduites et réutilisées',''],['Obstacles et ennemis',''],['Biscuits : total, cachés, arcs',''],['Victoire / échec / checkpoints',''],['Illustration de fin et texte',''],['Niveau suivant (id)','']],['45%','55%'])}</div></div>''')
