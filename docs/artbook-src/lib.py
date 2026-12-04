import json, html
FONTS='../w/node_modules/@fontsource/'
CSS='''
@font-face{font-family:'Fraunces';font-weight:400;src:url(%(f)sfraunces/files/fraunces-latin-400-normal.woff2)}
@font-face{font-family:'Fraunces';font-weight:600;src:url(%(f)sfraunces/files/fraunces-latin-600-normal.woff2)}
@font-face{font-family:'Fraunces';font-weight:700;src:url(%(f)sfraunces/files/fraunces-latin-700-normal.woff2)}
@font-face{font-family:'Fraunces';font-weight:800;src:url(%(f)sfraunces/files/fraunces-latin-800-normal.woff2)}
@font-face{font-family:'Inter';font-weight:400;src:url(%(f)sinter/files/inter-latin-400-normal.woff2)}
@font-face{font-family:'Inter';font-weight:600;src:url(%(f)sinter/files/inter-latin-600-normal.woff2)}
@font-face{font-family:'Inter';font-weight:700;src:url(%(f)sinter/files/inter-latin-700-normal.woff2)}
@font-face{font-family:'Pixelify';font-weight:400;src:url(%(f)spixelify-sans/files/pixelify-sans-latin-400-normal.woff2)}
@font-face{font-family:'Pixelify';font-weight:700;src:url(%(f)spixelify-sans/files/pixelify-sans-latin-700-normal.woff2)}
''' % {'f':FONTS}
CSS+='''
@page{size:297mm 210mm;margin:0}
:root{--ink:#1a1428;--ink2:#2b2340;--ink3:#3d3358;--gold:#ffd166;--gold2:#c9a227;--paper:#f5efe0;--paper2:#ebe3cf;--line:#d8ccb0;--red:#c51b1f;--org:#e08f3a;--blue:#4fa3ff;--green:#5f9e3a;--vio:#6b5ca5;--mut:#6d6580}
*{box-sizing:border-box;margin:0;padding:0}
html{-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{font-family:'Inter',sans-serif;font-size:9.6pt;line-height:1.45;color:var(--ink2)}
.page{width:297mm;height:210mm;position:relative;overflow:hidden;page-break-after:always;background:var(--paper)}
.page.dark{background:var(--ink);color:#efe8ff}
.hd{position:absolute;left:14mm;right:14mm;top:7mm;height:6mm;display:flex;justify-content:space-between;align-items:center;font-size:6.4pt;letter-spacing:.16em;text-transform:uppercase;color:var(--mut);border-bottom:.3mm solid var(--line);padding-bottom:1.6mm}
.hd b{color:var(--ink2);font-weight:700}
.dark .hd{color:#9a90b8;border-color:#3d3358}.dark .hd b{color:var(--gold)}
.ft{position:absolute;left:14mm;right:14mm;bottom:6mm;display:flex;justify-content:space-between;font-size:6.4pt;color:var(--mut);letter-spacing:.08em}
.ft .n{font-family:'Pixelify';font-size:9pt;color:var(--ink2);letter-spacing:0}
.dark .ft{color:#9a90b8}.dark .ft .n{color:var(--gold)}
.body{position:absolute;left:14mm;right:14mm;top:17mm;bottom:13mm}
h1{font-family:'Fraunces',serif;font-weight:800;font-size:25pt;line-height:1.05;color:var(--ink);letter-spacing:-.01em}
h2{font-family:'Fraunces',serif;font-weight:700;font-size:15pt;line-height:1.15;color:var(--ink)}
h3{font-family:'Fraunces',serif;font-weight:700;font-size:11.5pt;color:var(--ink);margin-bottom:1mm}
h4{font-family:'Inter';font-size:7.4pt;letter-spacing:.14em;text-transform:uppercase;color:var(--red);font-weight:700;margin-bottom:1mm}
.dark h1,.dark h2,.dark h3{color:#fff}.dark h4{color:var(--gold)}
.kick{font-family:'Pixelify';font-size:9pt;color:var(--red);letter-spacing:.12em;text-transform:uppercase;margin-bottom:1.5mm}
.dark .kick{color:var(--gold)}
p{margin-bottom:1.8mm}
.lead{font-family:'Fraunces',serif;font-size:12.5pt;line-height:1.38;color:var(--ink);font-weight:400}
.dark .lead{color:#fff}
ul{padding-left:4mm;margin-bottom:1.8mm}li{margin-bottom:.8mm}
.cols{display:grid;gap:7mm}.c2{grid-template-columns:1fr 1fr}.c3{grid-template-columns:1fr 1fr 1fr}.c4{grid-template-columns:repeat(4,1fr)}
.card{background:#fff;border:.3mm solid var(--line);border-radius:2mm;padding:4.5mm}
.card.d{background:var(--ink2);color:#efe8ff;border-color:var(--ink3)}.card.d h3{color:var(--gold)}
.card.g{background:var(--paper2)}
img{display:block}
.pix{image-rendering:pixelated}
.fig{position:relative}
.cap{font-size:7pt;color:var(--mut);margin-top:1.2mm;letter-spacing:.02em}
.dark .cap{color:#9a90b8}
.tag{display:inline-block;font-size:5.8pt;font-weight:700;letter-spacing:.1em;text-transform:uppercase;padding:.5mm 1.8mm;border-radius:5mm;white-space:nowrap;vertical-align:middle}
.t-ok{background:#dff0d2;color:#2f6a12;border:.25mm solid #9cc783}
.t-env{background:#ffeec2;color:#7a5600;border:.25mm solid #e4c25f}
.t-todo{background:#f6dcdc;color:#8d1b1b;border:.25mm solid #e0a2a2}
.t-cpt{background:#e5def7;color:#4a3a8c;border:.25mm dashed #8f7fd0}
.t-ver{background:#dcecf7;color:#1c5a8c;border:.25mm solid #9cc3e0}
table{width:100%;border-collapse:collapse;font-size:8pt;background:#fff}
th{background:var(--ink2);color:#fff;text-align:left;padding:1.3mm 2mm;font-weight:600;font-size:6.6pt;letter-spacing:.06em;text-transform:uppercase}
td{padding:1.6mm 2.2mm;border-bottom:.2mm solid var(--line);vertical-align:top}
tr:nth-child(even) td{background:#faf6ea}
td.k{font-weight:700;color:var(--ink)}
.sw{display:flex;flex-direction:column;border-radius:1.5mm;overflow:hidden;border:.25mm solid rgba(0,0,0,.18);background:#fff}
.sw i{display:block;height:11mm}.sw span{font-size:5.8pt;padding:.8mm 1.4mm;font-family:'JetBrains Mono','DejaVu Sans Mono',monospace;line-height:1.25}
.sw span em{font-style:normal;color:var(--mut);display:block;font-family:'Inter';font-size:5.4pt}
.swrow{display:grid;gap:1.6mm}
.fullbleed{position:absolute;inset:0;background-size:cover;background-position:center}
.shade{position:absolute;inset:0}
.pxlabel{font-family:'Pixelify';letter-spacing:.06em}
.note{border-left:1.2mm solid var(--gold2);background:#fff8dc;padding:2.4mm 3.5mm;font-size:8.2pt;margin-bottom:2mm;border-radius:0 1.5mm 1.5mm 0}
.note.r{border-color:var(--red);background:#fde9e9}
.note.v{border-color:var(--vio);background:#efeaff}
.stage{background:linear-gradient(#3b3158,#2b2340);border-radius:2mm;padding:3mm;display:flex;align-items:flex-end;justify-content:center;gap:2mm}
.stage.light{background:#cfe9d4}
.spec{background:#fff;border:.25mm solid var(--line);border-radius:1.5mm;padding:1.5mm;text-align:center;font-size:5.8pt;color:var(--mut)}
.spec .im{height:17mm;display:flex;align-items:flex-end;justify-content:center;background:linear-gradient(#4b4167,#2b2340);border-radius:1mm;padding:1.5mm}
.spec .im img{max-height:100%;max-width:100%;object-fit:contain}
.spec b{display:block;font-family:'JetBrains Mono',monospace;font-weight:400;color:var(--ink2);margin-top:1mm}
.big{font-family:'Pixelify';font-size:22pt;color:var(--red);line-height:1}
.kpi{background:#fff;border:.3mm solid var(--line);border-radius:2mm;padding:3mm;text-align:center}
.kpi .big{display:block}.kpi small{font-size:6.4pt;color:var(--mut);letter-spacing:.06em;text-transform:uppercase}
.bar{height:3mm;background:#e5dcc4;border-radius:1.5mm;overflow:hidden;position:relative}.bar i{display:block;height:100%;border-radius:1.5mm}
.tight table{font-size:7.3pt}.tight td{padding:.7mm 2mm}.tight img{max-height:7mm;width:auto}
.rot{transform:rotate(-1.2deg)}
.frame{border:1.2mm solid #fff;box-shadow:0 .8mm 2.5mm rgba(26,20,40,.35);background:#fff}
.dark .frame{border-color:#efe8ff}
.crop{overflow:hidden;position:relative}
.crop img{width:100%;height:100%;object-fit:cover}
'''
def e(s): return html.escape(str(s))
PAGES=[]; CHAPTERS=[]; CUR={'ch':'', 'n':0}
KEYS={}
def page(body, ch=None, dark=False, hd=True, label=None, raw=False, cls='', key=None):
    n=len(PAGES)+1
    if key: KEYS[key]=n
    chn = ch if ch is not None else CUR['ch']
    h=''
    if hd:
        h=f'<div class="hd"><span><b>Georges &amp; Harley Adventures</b> &nbsp;·&nbsp; Game Artbook</span><span>{e(chn)}</span></div>'
        h+=f'<div class="ft"><span>Document de préproduction · v1.0 · 4 décembre 2026</span><span class="n">{n:02d}</span></div>'
    inner = body if raw else f'<div class="body">{body}</div>'
    PAGES.append(f'<section class="page {"dark" if dark else ""} {cls}">{h}{inner}</section>')
    return n
def tag(kind,txt=None):
    m={'ok':'VALIDÉ','env':'ENVISAGÉ','todo':'À CONCEVOIR','cpt':'CONCEPT','ver':'IMPLÉMENTÉ'}
    return f'<span class="tag t-{kind}">{txt or m[kind]}</span>'
def st(kind):
    m={'dispo':('ok','DISPONIBLE'),'amel':('env','À AMÉLIORER'),'creer':('todo','À CRÉER'),'prov':('env','PROVISOIRE')}
    k,t=m[kind]; return tag(k,t)
def img(src,style='',cls='',alt=''):
    return f'<img src="img/{src}" class="{cls}" style="{style}" alt="{alt}">'
def sw(hexc,name,sub=''):
    return f'<div class="sw"><i style="background:{hexc}"></i><span>{hexc.upper()}<em>{e(name)}{(" · "+e(sub)) if sub else ""}</em></span></div>'
def swrow(items,cols=None):
    cols=cols or len(items)
    return f'<div class="swrow" style="grid-template-columns:repeat({cols},1fr)">'+''.join(sw(*i) for i in items)+'</div>'
def spec(src,name,cls='pix'):
    return f'<div class="spec"><div class="im">{img(src,cls=cls)}</div><b>{e(name)}</b></div>'
def table(head,rows,widths=None):
    t='<table>'
    if widths: t+='<colgroup>'+''.join(f'<col style="width:{w}">' for w in widths)+'</colgroup>'
    t+='<tr>'+''.join(f'<th>{h}</th>' for h in head)+'</tr>'
    for r in rows: t+='<tr>'+''.join(f'<td class="{"k" if i==0 else ""}">{c}</td>' for i,c in enumerate(r))+'</tr>'
    return t+'</table>'
def opener(num,title,sub,bg,items,pos='50% 50%'):
    global CUR
    CUR['ch']=f'Chapitre {num} — {title}'
    n=len(PAGES)+1
    CHAPTERS.append((num,title,n,sub))
    lst=''.join(f'<li>{e(i)}</li>' for i in items)
    raw=f'''<div class="fullbleed" style="background-image:url(img/{bg});background-position:{pos}"></div>
<div class="shade" style="background:linear-gradient(90deg,rgba(26,20,40,.93) 0%,rgba(26,20,40,.82) 38%,rgba(26,20,40,.15) 75%)"></div>
<div style="position:absolute;left:22mm;top:44mm;width:140mm">
<div class="pxlabel" style="font-size:64pt;color:var(--gold);line-height:.9">{num:02d}</div>
<div class="kick" style="margin-top:6mm">Chapitre {num}</div>
<h1 style="color:#fff;font-size:34pt;margin-bottom:5mm">{title}</h1>
<p class="lead" style="color:#e4dcf7;margin-bottom:6mm">{sub}</p>
<ul style="color:#cfc6ea;font-size:8pt;columns:2;column-gap:8mm;list-style:square">{lst}</ul></div>
<div class="ft" style="color:#bfb5dc"><span>Georges &amp; Harley Adventures · Game Artbook</span><span class="n" style="color:var(--gold)">{n:02d}</span></div>'''
    PAGES.append(f'<section class="page dark">{raw}</section>')
    return n

# ------------ level maps -------------
def level_svg(lv, x0, x1, ann=None, sections=None, wmm=269, ymin=330, ymax=1010, ground=896):
    H=ymax-ymin; W=x1-x0
    s=[f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x0} {ymin} {W} {H}" style="width:{wmm}mm;height:{wmm*H/W:.1f}mm;display:block;border-radius:2mm" preserveAspectRatio="none">']
    s.append(f'<defs><linearGradient id="sk{x0}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a3f78"/><stop offset=".7" stop-color="#d98a6a"/><stop offset="1" stop-color="#f6b48b"/></linearGradient></defs>')
    s.append(f'<rect x="{x0}" y="{ymin}" width="{W}" height="{H}" fill="url(#sk{x0})" opacity=".92"/>')
    if sections:
        for (a,b,lab,col) in sections:
            if b<x0 or a>x1: continue
            a2=max(a,x0); b2=min(b,x1)
            s.append(f'<rect x="{a2}" y="{ymin}" width="{b2-a2}" height="{H}" fill="{col}" opacity=".10"/>')
            s.append(f'<line x1="{a2}" y1="{ymin}" x2="{a2}" y2="{ymax}" stroke="#fff" stroke-opacity=".35" stroke-dasharray="10 12" stroke-width="3"/>')
            s.append(f'<text x="{a2+18}" y="{ymin+52}" font-family="Pixelify" font-size="44" fill="#fff" opacity=".95">{e(lab)}</text>')
    # ruler
    for x in range((x0//500)*500, x1+1, 500):
        if x<x0: continue
        s.append(f'<line x1="{x}" y1="{ymax-26}" x2="{x}" y2="{ymax}" stroke="#fff" stroke-opacity=".6" stroke-width="3"/><text x="{x+8}" y="{ymax-8}" font-family="Inter" font-size="26" fill="#fff" opacity=".85">{x}</text>')
    for p in lv['platforms']:
        if p['x']+p['width']<x0 or p['x']>x1: continue
        st=p.get('style')
        if st=='floating':
            s.append(f'<rect x="{p["x"]}" y="{p["y"]}" width="{p["width"]}" height="22" rx="8" fill="#8fd16a" stroke="#1a1428" stroke-width="4"/>')
        else:
            col={'ground':'#8a5a33','rock':'#7b7f86'}.get(st,'#8a5a33')
            s.append(f'<rect x="{p["x"]}" y="{p["y"]}" width="{p["width"]}" height="{min(p["height"],ymax-p["y"]+40)}" fill="{col}" stroke="#1a1428" stroke-width="4"/>')
            s.append(f'<rect x="{p["x"]}" y="{p["y"]}" width="{p["width"]}" height="16" fill="#5f9e3a"/>')
    for o in lv['objects']:
        t=o['type']; x=o['x']; y=o['y']
        if x<x0-100 or x>x1+100 or t in('hint',): continue
        if t=='biscuit':
            if o.get('hidden'): s.append(f'<circle cx="{x}" cy="{y}" r="17" fill="none" stroke="#ffd166" stroke-width="6" stroke-dasharray="7 6"/>')
            else: s.append(f'<circle cx="{x}" cy="{y}" r="17" fill="#ffd166" stroke="#7a5600" stroke-width="4"/>')
        elif t=='hazard': s.append(f'<path d="M{x-35} {y+30} L{x-18} {y} L{x} {y+30} L{x+18} {y} L{x+35} {y+30}Z" fill="#c51b1f" stroke="#1a1428" stroke-width="4"/>')
        elif t=='checkpoint': s.append(f'<line x1="{x}" y1="{y}" x2="{x}" y2="{y-95}" stroke="#1a1428" stroke-width="7"/><path d="M{x} {y-95} L{x+52} {y-78} L{x} {y-60}Z" fill="#7dff9b" stroke="#1a1428" stroke-width="4"/>')
        elif t=='sign': s.append(f'<rect x="{x-17}" y="{y-52}" width="34" height="28" fill="#e9dcb8" stroke="#1a1428" stroke-width="4"/><line x1="{x}" y1="{y-24}" x2="{x}" y2="{y}" stroke="#1a1428" stroke-width="6"/>')
        elif t=='digSpot': s.append(f'<ellipse cx="{x}" cy="{y-8}" rx="42" ry="14" fill="#3a2414" stroke="#ffd166" stroke-width="5"/>')
        elif t=='barkTarget': s.append(f'<path d="M{x-20} {y} L{x-20} {y-70} Q{x} {y-100} {x+20} {y-70} L{x+20} {y}Z" fill="#5c9eaf" stroke="#1a1428" stroke-width="4"/><circle cx="{x}" cy="{y-50}" r="{o.get("radius",200)}" fill="none" stroke="#7aceeb" stroke-opacity=".75" stroke-dasharray="14 12" stroke-width="4"/>')
        elif t=='gate': s.append(f'<rect x="{x-o["width"]/2}" y="{o["y"]}" width="{o["width"]}" height="{o["height"]}" fill="#a55cd8" fill-opacity=".55" stroke="#e5c8ff" stroke-width="5"/>')
        elif t=='lever': s.append(f'<rect x="{x-20}" y="{y-14}" width="40" height="14" fill="#444" stroke="#1a1428" stroke-width="3"/><line x1="{x}" y1="{y-14}" x2="{x+20}" y2="{y-58}" stroke="#ff7a59" stroke-width="9" stroke-linecap="round"/>')
        elif t=='pressurePlate': s.append(f'<rect x="{x-45}" y="{y-14}" width="90" height="14" rx="4" fill="#4fa3ff" stroke="#1a1428" stroke-width="4"/>')
        elif t=='bouncePad': s.append(f'<path d="M{x-45} {y} Q{x} {y-90} {x+45} {y}Z" fill="#ff7ad9" stroke="#1a1428" stroke-width="5"/><path d="M{x} {y-100} L{x} {y-o["height"]+60}" stroke="#ff7ad9" stroke-width="5" stroke-dasharray="4 14" stroke-linecap="round"/>')
        elif t=='crate': 
            sz=o.get('size',80); s.append(f'<rect x="{x-sz/2}" y="{y}" width="{sz}" height="{sz}" fill="#9a8f8a" stroke="#1a1428" stroke-width="5"/>' if False else f'<rect x="{x-sz/2}" y="{y}" width="{sz}" height="{sz}" fill="#b9b2a0" stroke="#1a1428" stroke-width="5"/>')
        elif t=='narrowPassage': s.append(f'<rect x="{x-o["width"]/2}" y="{y}" width="{o["width"]}" height="{o["height"]}" fill="#1a1428" fill-opacity=".85" stroke="#ffa53a" stroke-width="4" stroke-dasharray="10 8"/>')
        elif t=='movingPlatform':
            tx=o['to']['x']; s.append(f'<line x1="{x}" y1="{y}" x2="{tx}" y2="{y}" stroke="#fff" stroke-width="4" stroke-dasharray="8 10"/><rect x="{x-o["width"]/2}" y="{y-8}" width="{o["width"]}" height="22" rx="8" fill="#b07a4a" stroke="#1a1428" stroke-width="4"/><rect x="{tx-o["width"]/2}" y="{y-8}" width="{o["width"]}" height="22" rx="8" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="3" stroke-dasharray="6 6"/>')
        elif t=='goal': s.append(f'<rect x="{x-o["width"]/2}" y="{y}" width="{o["width"]}" height="{o["height"]}" fill="#7dff9b" fill-opacity=".25" stroke="#7dff9b" stroke-width="5" stroke-dasharray="14 10"/>')
    if lv.get('spawns'):
        for who,p in lv['spawns'].items():
            if x0<=p['x']<=x1: s.append(f'<circle cx="{p["x"]}" cy="{p["y"]-30}" r="26" fill="{"#4fa3ff" if who=="human" else "#ffa53a"}" stroke="#fff" stroke-width="6"/><text x="{p["x"]}" y="{p["y"]-20}" text-anchor="middle" font-family="Inter" font-weight="700" font-size="30" fill="#1a1428">{"G" if who=="human" else "H"}</text>')
    for a in (ann or []):
        ax,ay,txt=a
        if not (x0<=ax<=x1): continue
        s.append(f'<circle cx="{ax}" cy="{ay}" r="30" fill="#fff" stroke="#c51b1f" stroke-width="7"/><text x="{ax}" y="{ay+12}" text-anchor="middle" font-family="Pixelify" font-weight="700" font-size="36" fill="#c51b1f">{txt}</text>')
    s.append('</svg>')
    return ''.join(s)

