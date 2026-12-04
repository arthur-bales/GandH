from lib import *
import math
OK=tag('ok'); ENV=tag('env'); TODO=tag('todo'); CPT=tag('cpt')
opener(6,'Gameplay et mécaniques','Courir, flairer, creuser, aboyer, pousser, conduire : ce qui est réellement implémenté.','end_trafic.jpg',['Contrôles','Déplacements et physique','Capacités et interactions','Dégâts, vies, progression','Conduite du Trafic','Retours visuels et sonores'],'50% 30%')
def key(k,w=None): return f'<span style="display:inline-block;min-width:{w or 7}mm;text-align:center;padding:.8mm 1.8mm;border:.35mm solid var(--ink2);border-bottom-width:.9mm;border-radius:1.2mm;background:#fff;font-family:Pixelify;font-size:8pt;color:var(--ink);margin:0 .4mm">{k}</span>'
page(f'''<div class="kick">6.1 · Contrôles</div><h1 style="margin-bottom:3mm">Clavier et tactile</h1>
<div class="cols" style="grid-template-columns:1.4fr 1fr;gap:8mm"><div>
{table(['Action','Clavier','Tactile','Qui'],[
['Se déplacer',key('←')+key('→')+' · '+key('A')+key('D')+' · '+key('Q')+key('D')+' (AZERTY)','◀ ▶','Tous'],
['Sauter',key('Espace',16)+key('↑')+key('W')+key('Z'),'bouton SAUT','Tous'],
['Changer de personnage',key('TAB',10),'⇄ CHANGER','N2'],
['Interagir (creuser, levier)',key('E'),'✋ / ⛏','Tous'],
['Aboyer',key('B'),'bouton ABOYER','Harley'],
['Renifler',key('R'),'bouton RENIFLER','Harley'],
['Pause / menu',key('P')+key('Échap',12),'bouton PAUSE','Tous'],
['Banc d’animations',key('V'),'menu pause','Outil'],
['Debug hitbox',key('F1',10),'—','Outil'],
['Conduite : accélérer',key('→')+key('D'),'GAZ (appui continu)','N3'],
['Conduite : freiner',key('←')+key('A')+key('Q'),'FREIN','N3'],
['Conduite : klaxon',key('Espace',16),'KLAXON','N3']],['30%','35%','22%','13%'])}
<p class="cap" style="margin-top:2mm">Tactile multi-touches : plusieurs boutons peuvent être tenus ensemble. Test sur vrai téléphone non encore coché dans la checklist du README {tag('todo','À TESTER')}.</p></div>
<div><h4>Boutons tactiles pixel art {OK}</h4><div class="stage" style="gap:3mm;padding:4mm;flex-wrap:wrap">{img('btn_left.png',style='height:17mm',cls='pix')}{img('btn_right.png',style='height:17mm',cls='pix')}{img('btn_jump.png',style='height:17mm',cls='pix')}{img('btn_sniff.png',style='height:17mm',cls='pix')}{img('btn_dig.png',style='height:17mm',cls='pix')}{img('btn_bark.png',style='height:17mm',cls='pix')}{img('btn_pause.png',style='height:11mm',cls='pix')}</div>
<p class="cap">gauche · droite · saut · renifler · creuser · aboyer · pause. Un 8e bouton « GUEET » de la planche source n’est pas utilisé.</p>
<div class="frame" style="margin-top:3mm">{img('mobile.jpg',style='width:100%')}</div><p class="cap">Capture en émulation tactile 844×390 (smartphone paysage).</p></div></div>''',key='controles')

# physics
def arc(h,tup,mult,vmax,ox,color,H0):
    g=2*h/tup**2; tf=math.sqrt(2*h/(g*mult)); du=vmax*tup; dd=vmax*tf
    return du,dd,tf,g,f'<path d="M{ox} {H0} Q{ox+du/2} {H0-h} {ox+du} {H0-h} Q{ox+du+dd/2} {H0-h} {ox+du+dd} {H0}" stroke="{color}" stroke-width="3" fill="none" stroke-dasharray="8 5"/>'
duH,ddH,tfH,gH,arcH=arc(128,.34,1.7,320,40,'#ffa53a',230)
duG,ddG,tfG,gG,arcG=arc(140,.38,1.6,270,40,'#4fa3ff',230)
def bar(v,mx,col): return f'<div class="bar"><i style="width:{100*v/mx:.0f}%;background:{col}"></i></div>'
def cmp(label,a,b,mx,unit=''):
    return f'<tr><td class="k" style="width:28%">{label}</td><td style="width:36%"><div style="display:flex;gap:2mm;align-items:center">{bar(a,mx,"#ffa53a")}<b style="width:16mm">{a}{unit}</b></div></td><td style="width:36%"><div style="display:flex;gap:2mm;align-items:center">{bar(b,mx,"#4fa3ff")}<b style="width:16mm">{b}{unit}</b></div></td></tr>'
page(f'''<div class="kick">6.2 · Déplacements et physique</div><h1 style="margin-bottom:3mm">Deux sensations de jeu</h1>
<div class="cols" style="grid-template-columns:1.15fr 1fr;gap:8mm"><div>
<table><tr><th>Réglage</th><th style="background:#a8661a">Harley</th><th style="background:#245c9a">Georges</th></tr>
{cmp('Vitesse max (px/s)',320,270,340)}{cmp('Accélération (px/s²)',2600,2200,2700)}{cmp('Décélération (px/s²)',3000,2600,3100)}{cmp('Saut max (px)',128,140,150)}{cmp('Temps jusqu’au sommet (s)',.34,.38,.4)}{cmp('Chute max (px/s)',950,950,1000)}{cmp('Maîtrise en l’air (×)',.8,.75,1)}{cmp('Hauteur visible (px)',70,120,130)}</table>
<h3 style="margin-top:4mm">Règles communes {OK}</h3>
<ul><li><b>Saut à hauteur variable</b> : relâcher tôt coupe l’élan (×0,45).</li><li><b>Temps de grâce</b> 0,1 s après avoir quitté un rebord (coyote time) ; <b>saut mémorisé</b> 0,12 s avant l’atterrissage.</li><li><b>Chute plus rapide que la montée</b> (gravité ×1,6 pour Georges, ×1,7 pour Harley) : sauts nets, pas flottants.</li><li><b>Double saut désactivé</b> (décision : « disabled by default, as requested »).</li><li>Réception animée seulement après 0,45 s de vol.</li><li>Plateformes <b>traversables par-dessous</b> ; plateformes mobiles qui transportent ; rocher poussé à 45 % de vitesse.</li></ul></div>
<div><div class="stage" style="flex-direction:column;align-items:stretch;padding:4mm"><div class="pxlabel" style="color:var(--gold);font-size:8pt">COURBES DE SAUT À L’ÉCHELLE {CPT}</div>
<svg viewBox="0 0 360 250" style="width:100%"><rect x="0" y="230" width="360" height="12" fill="#5f9e3a"/><rect x="0" y="236" width="360" height="14" fill="#8a5a33"/>{arcH}{arcG}
<rect x="14" y="{230-70}" width="22" height="70" fill="#ffa53a" opacity=".35" stroke="#ffa53a"/><rect x="40" y="{230-0}" width="0" height="0"/>
<text x="{40+duH}" y="{230-128-6}" text-anchor="middle" fill="#ffa53a" font-family="Inter" font-size="10" font-weight="700">Harley · 128 px · ≈{duH+ddH:.0f} px de portée</text>
<text x="{40+duG}" y="{230-140-18}" text-anchor="middle" fill="#9ad1ff" font-family="Inter" font-size="10" font-weight="700">Georges · 140 px · ≈{duG+ddG:.0f} px de portée</text>
<rect x="14" y="{230-120}" width="14" height="120" fill="none" stroke="#9ad1ff" stroke-dasharray="3 3"/></svg>
<div class="cap" style="color:#bfb5dc">Calcul à partir des réglages (vitesse max constante, sans accélération). Les rectangles figurent la taille visible de chaque personnage à gauche.</div></div>
<div class="cols c2" style="gap:3mm;margin-top:3mm"><div class="kpi"><span class="big" style="font-size:15pt">{int(gH)}</span><small>gravité Harley (px/s²)</small></div><div class="kpi"><span class="big" style="font-size:15pt">{int(gG)}</span><small>gravité Georges (px/s²)</small></div></div>
<div class="note" style="margin-top:3mm"><b>Collisions :</b> Arcade Physics de Phaser ; boîtes de collision plus petites que les sprites (Harley 54×50, Georges 48×112) ; F1 les affiche. La caméra suit à 1,3× avec une avance de 90 px.</div></div></div>''')

# abilities matrix
Y='<span style="color:#2f6a12;font-weight:700">●</span>'; N='<span style="color:#b9b0c8">—</span>'
page(f'''<div class="kick">6.3 · Capacités et interactions</div><h1 style="margin-bottom:3mm">Qui peut faire quoi</h1>
<div class="cols" style="grid-template-columns:1.1fr 1fr;gap:8mm"><div>
{table(['Interaction','Harley','Georges','Fonctionnement',''],[
['Flairer (R)',Y,N,'Révèle les biscuits cachés dans un rayon de 340 px ; un indice apparaît quand il y en a un près de lui.',OK],
['Creuser (E)',Y,N,'Sur une zone de terre fraîche : animation de creusement, particules de terre, récompense (biscuit enterré).',OK],
['Aboyer (B)',Y,N,'Onde visible ; les pierres runiques dans le rayon (≈ 200–230 px) s’éveillent et ouvrent leurs portes.',OK],
['Se faufiler',Y,N,'Les terriers (passages étroits) ne laissent passer que Harley.',OK],
['Pousser un rocher',N,Y,'Rocher de 80 px, poussé à 45 % de la vitesse ; sert de marche vers un rebord.',OK],
['Levier (E)',N,Y,'« Seul Georges peut l’activer » ; déclenche une plateforme mobile.',OK],
['Dalle à pression',N,Y,'Georges, assez lourd, maintient une trappe ouverte tant qu’il reste dessus.',OK],
['Ramasser un biscuit',Y,Y,'Compteur « n / total » ; étincelles et son.',OK],
['Tremplin champignon',Y,Y,'Rebond haut (420–470 px), son « boing ».',OK],
['Changer (TAB)',Y,Y,'Anneau d’effet et petit rebond du personnage choisi ; positions conservées.',OK]],['20%','8%','8%','52%','12%'])}</div>
<div><h4>Indices contextuels {OK}</h4><div class="stage" style="padding:4mm;gap:4mm;flex-wrap:wrap;background:linear-gradient(#3b3158,#2b2340)">
<div style="background:#fff3c4;border:.5mm solid #c9a227;padding:1.5mm 3mm;font-size:7.5pt;border-radius:1mm;color:#2b2340;font-family:Pixelify">E : Creuser</div><div style="background:#fff3c4;border:.5mm solid #c9a227;padding:1.5mm 3mm;font-size:7.5pt;border-radius:1mm;color:#2b2340;font-family:Pixelify">Activer le levier</div><div style="background:#fff3c4;border:.5mm solid #c9a227;padding:1.5mm 3mm;font-size:7.5pt;border-radius:1mm;color:#2b2340;font-family:Pixelify">Seul Georges peut l’activer</div><div style="background:#fff3c4;border:.5mm solid #c9a227;padding:1.5mm 3mm;font-size:7.5pt;border-radius:1mm;color:#2b2340;font-family:Pixelify">Un aboiement réveillerait la pierre</div></div>
<p class="cap">Bulles d’interaction au-dessus de l’objet, qui disent <b>quoi faire</b> ou <b>pourquoi on ne peut pas</b> (messages relevés dans le code).</p>
<div class="frame">{img('c_f1_4.jpg',style='width:100%;height:46mm;object-fit:cover;object-position:50% 70%')}</div><p class="cap">Capture : halo cyan autour de la pierre runique, bulle « E : Aboyer ».</p>
<div class="note v"><b>Synergies :</b> Harley ouvre (rune, terrier), Georges porte (rocher, dalle, levier). Les puzzles du niveau 2 combinent systématiquement les deux : par exemple <i>Georges tient la dalle → Harley passe la trappe → Harley aboie → Georges rejoint</i>.</div></div></div>''')

page(f'''<div class="kick">6.4 · Dégâts, vies et progression</div><h1 style="margin-bottom:3mm">Une difficulté qui pardonne</h1>
<div class="cols c3" style="gap:6mm"><div class="card"><h3>Vies {OK}</h3><div style="display:flex;gap:2mm;margin-bottom:2mm"><span style="color:#e63946;font-size:16pt">❤ ❤ ❤</span></div><ul><li><b>3 cœurs par personnage</b>, affichés dans le HUD.</li><li>Un piège à loup, des ronces ou une chute dans un gouffre retirent <b>1 cœur</b>.</li><li>Après un dégât : <b>1,2 s d’invulnérabilité</b> (clignotement) et recul.</li></ul></div>
<div class="card"><h3>Mort et réapparition {OK}</h3><ul><li>À 0 cœur : animation « mort » (Georges) ou « dégât » (Harley, pas d’animation de mort), puis réapparition au <b>dernier checkpoint</b> avec <b>3 cœurs</b>.</li><li>Une chute dans le vide : flash blanc, le personnage revient au checkpoint, −1 cœur.</li><li>Checkpoint = <b>lanterne</b>, mémorisé <b>par personnage</b>.</li><li>Pas d’écran « Game Over », pas de vies limitées.</li></ul></div>
<div class="card"><h3>Sauvegarde {OK}</h3><ul><li>Dans le navigateur (<span class="pxlabel">localStorage</span>) : niveaux débloqués, meilleurs biscuits et meilleur temps par niveau (niv. 3 : manifestants renversés).</li><li>Rejouer n’efface rien : seules les améliorations sont gardées.</li><li>« JOUER » reprend au dernier niveau débloqué ; boutons Niveau 1 / 2 / 3.</li></ul></div></div>
<h3 style="margin:5mm 0 2mm">Cycle de jeu observé</h3>
<div style="display:flex;gap:3mm;align-items:stretch">{''.join(f'<div class="card g" style="flex:1;padding:3mm;text-align:center"><div class="big" style="font-size:14pt">{i}</div><b>{t}</b><p style="margin:1mm 0 0;font-size:7.8pt">{d}</p></div>' + ('<div style="align-self:center;font-size:14pt;color:var(--red)">→</div>' if i<6 else '') for i,t,d in [(1,'Panneau','annonce la mécanique'),(2,'Essai','l’objet est mis en évidence (halo)'),(3,'Réussite','l’indice disparaît, biscuit ou passage'),(4,'Erreur','−1 cœur, retour doux'),(5,'Checkpoint','lanterne atteinte'),(6,'Fin','écran illustré + déblocage')])}</div>
<div class="note r" style="margin-top:5mm"><b>Non défini :</b> dégâts au van (aucun), système de score global, monnaie, améliorations, difficulté réglable, mode accessibilité, vies bonus.</div>''')

# driving
page(f'''<div class="kick">6.5 · Conduite du Trafic</div><h1 style="margin-bottom:3mm">Une conduite arcade, sans échec</h1>
<div class="cols" style="grid-template-columns:1fr 1.15fr;gap:8mm"><div>
<div class="frame">{img('r3_2.jpg',style='width:100%;height:60mm;object-fit:cover')}</div><p class="cap">Impact : manifestant éjecté, étoile « POW ! BOING ! », compteur de manifestants, vitesse au cadran.</p>
{table(['Réglage','Valeur','≈ km/h'],[['Vitesse max','760 px/s','127'],['Vitesse de renversement','180 px/s','30'],['Vitesse de décollage (bosse)','420 px/s','70'],['Accélération','620 px/s² (30 % au sommet)','—'],['Freinage','1 500 px/s²','—'],['Résistance au roulement','170 px/s²','—'],['Portée du klaxon','520 px','—'],['Recharge du klaxon','1,2 s','—'],['Vitesse après un impact','86 %','—'],['Radar','limite 60 km/h, amende 2 biscuits','—']],['44%','38%','18%'])}</div>
<div><h4>Mécaniques</h4>
{table(['Mécanique','Fonctionnement','Intérêt'],[
['Accélérer / freiner','Appui continu ; accélération forte à basse vitesse, progressive ensuite ; le relief ralentit en montée.','Sensation de poids sans simulation.'],
['Renverser','Au-dessus de 30 km/h le manifestant est éjecté en rotation, compté une seule fois ; en dessous, le van rebondit (« Trop lent ! »).','Récompense la prise de vitesse.'],
['Klaxon','Fait sauter et fige 0,9 s le manifestant devant (portée 520 px).','Préparer un impact, choix tactique.'],
['Bosses','3 tremplins : le van décolle à ≥ 70 km/h ; 4 biscuits dessinent l’arc de saut.','Spectacle + collecte à risque.'],
['Radar','Zone 60 km/h : dépasser = flash blanc, −2 biscuits.','Seule contrainte négative du niveau.'],
['Pilote automatique','En fin de niveau : le van s’arrête tout seul devant la maison.','Fin sans effort.']],['20%','52%','28%'])}
<div class="note" style="margin-top:3mm"><b>Collisions et physique :</b> sol à profil de relief, gravité 2 300 (1 500 en l’air), suspension et rotation des roues, boîte de collision 290×120 px. Manifestants : trois comportements (fixe, va-et-vient, marcheur). Ils ne sont jamais retournés (pancartes lisibles).</div></div></div>''',key='conduite')

page(f'''<div class="kick">6.6 · Retours visuels et sonores</div><h1 style="margin-bottom:3mm">Chaque action répond à l’écran et au son</h1>
{table(['Événement','Retour visuel','Son (synthétisé)','État'],[
['Biscuit ramassé','Étincelles dorées, +1 au compteur','« biscuit » : deux bips ascendants + scintillement',OK],
['Saut','Animation de saut (aucun effet de particules)','« jump » : « boop » montant (Georges plus grave, Harley plus aigu)',OK],
['Tremplin champignon','Écrasement puis rebond','« bounce » : « boing » élastique',OK],
['Creusement','Gerbe de terre, trou','« dig » : grattements + bruits sourds',OK],
['Aboiement','Onde / anneau, pierre runique qui s’allume','« bark » : « ouaf » voisé, souffle',OK],
['Interaction possible','Halo or ou cyan, bulle de texte','—',OK],
['Dégât','Clignotement, recul','—',tag('todo','SON À CRÉER')],
['Changement de personnage','Anneau en expansion, rebond','—',tag('todo','SON À CRÉER')],
['Démarrage du Trafic','Le van part','« engine » : toux du démarreur puis grondement montant',OK],
['Moteur (conduite)','Roues qui tournent, cadran','Grondement continu dont la hauteur suit la vitesse',OK],
['Impact sur un manifestant','Éjection, étoile « POW ! », particules','« bonk » : choc sourd + « boing » ascendant',OK],
['Atterrissage du van','Rebond de suspension','« land » : choc de suspension',OK],
['Freinage','—','« skid » : crissement',OK],
['Klaxon','Manifestant qui sursaute','« honk » : deux tons « tuut-tuut », suivi d’un « ouaf » de Harley',OK],
['Radar','Flash blanc plein écran','« flash » : clic + sifflement',OK]],['21%','30%','37%','12%'])}''')
