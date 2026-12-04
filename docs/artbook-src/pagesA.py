from lib import *
P=json.load(open('palettes.json'))
# ---------------- COVER
page(f'''<div class="fullbleed" style="background-image:url(img/title_bg.jpg);background-position:50% 60%"></div>
<div class="shade" style="background:linear-gradient(180deg,rgba(26,20,40,.9) 0%,rgba(26,20,40,.55) 38%,rgba(26,20,40,0) 62%,rgba(26,20,40,.7) 100%)"></div>
<div style="position:absolute;left:0;right:0;top:15mm;text-align:center">
<div class="pxlabel" style="font-size:11pt;color:var(--gold);letter-spacing:.42em">GAME ARTBOOK</div>
<div style="margin:5mm auto 0;width:150mm">{img('logo.png',cls='',style='width:150mm')}</div>
<div style="font-family:Fraunces;font-size:12pt;color:#fff;margin-top:5mm;letter-spacing:.02em">Game Design Bible &amp; Direction artistique</div></div>
<div style="position:absolute;left:14mm;bottom:11mm;color:#fff;font-size:7pt;letter-spacing:.14em;text-transform:uppercase;line-height:1.7">Document de préproduction<br><span style="color:var(--gold)">État du prototype · 4 décembre 2026 · v1.0</span></div>
<div style="position:absolute;right:14mm;bottom:11mm;color:#fff;font-size:7pt;letter-spacing:.14em;text-transform:uppercase;text-align:right;line-height:1.7">Plateformer 2D pixel art<br><span style="color:var(--gold)">Phaser 3 · TypeScript · Web &amp; mobile</span></div>''',hd=False,raw=True,dark=True)

# ---------------- HOW TO READ
CUR['ch']='Avant-propos'
page(f'''<div class="cols" style="grid-template-columns:1.1fr 1fr;gap:12mm;height:100%">
<div><div class="kick">Avant-propos</div><h1 style="margin-bottom:5mm">Comment lire<br>cet ouvrage</h1>
<p class="lead" style="margin-bottom:4mm">Ce livre rassemble tout ce qui existe aujourd’hui du jeu — les images, les règles, les niveaux, les sons — et dit sans ambiguïté ce qui reste à inventer.</p>
<p>Il a été constitué à partir de ce que le dépôt du projet contient réellement : le code et les données des niveaux, les réglages de gameplay, les planches sources (<span class="pxlabel">art/source</span>), les spritesheets traitées, les décors, les boutons, les captures du jeu en fonctionnement, l’historique des modifications et le README. <b>Les conversations de conception elles-mêmes n’étaient pas accessibles</b> : toute décision ci-dessous est donc déduite de ce qui est <i>effectivement construit</i> ; rien n’a été ajouté pour « remplir ».</p>
<p>Les captures d’écran (chapitres 4, 5 et 8) sont de <b>vraies captures du prototype</b> ; les cartes de niveaux sont dessinées automatiquement à partir des données des niveaux (positions exactes des plateformes et des objets) ; les nuanciers sont échantillonnés directement dans les images du jeu.</p>
<div class="note r"><b>Attention éditoriale.</b> Les planches contiennent des éléments à portée réelle (voir p. §villains§ et p. §points§) : mentions politiques sur les pancartes des manifestants, logo constructeur sur le Trafic. Ils sont documentés tels quels, sans jugement, mais signalés pour décision.</div></div>
<div><h4>Les quatre statuts utilisés partout</h4>
<div class="card" style="margin-bottom=3mm;margin-bottom:3mm"><p>{tag('ok')} &nbsp;<b>Implémenté et visible dans le prototype</b> (code, données ou image présents dans le dépôt). C’est la seule catégorie traitée comme décision officielle.</p>
<p>{tag('env')} &nbsp;<b>Envisagé</b> : une trace existe (une étiquette « next », un asset inutilisé, un commentaire) mais rien n’est arrêté.</p>
<p>{tag('todo')} &nbsp;<b>À concevoir</b> : manque identifié, aucune décision connue.</p>
<p style="margin:0">{tag('cpt')} &nbsp;<b>Concept</b> : planche ou schéma ajouté par ce livre pour illustrer une piste ; <u>jamais</u> un asset définitif.</p></div>
<h4 style="margin-top:5mm">État des assets</h4>
<div class="card"><p>{st('dispo')} &nbsp;fichier final présent et utilisé en jeu.</p><p>{st('amel')} &nbsp;présent mais à retravailler ou à compléter.</p><p>{st('prov')} &nbsp;dessiné par le code en attendant un vrai asset.</p><p style="margin:0">{st('creer')} &nbsp;n’existe pas encore.</p></div>
<h4 style="margin-top:5mm">Le jeu en chiffres</h4>
<div class="cols c4" style="gap:2.5mm"><div class="kpi"><span class="big">3</span><small>niveaux jouables</small></div><div class="kpi"><span class="big">2</span><small>personnages</small></div><div class="kpi"><span class="big">82</span><small>biscuits à collecter</small></div><div class="kpi"><span class="big">11</span><small>effets sonores</small></div></div>
<p class="cap">Biscuits : 21 + 27 + 34. Effets sonores : synthétisés en code (p. §audio§).</p></div></div>''')
TOC_IDX=len(PAGES); PAGES.append('')  # placeholder TOC (page 3)
