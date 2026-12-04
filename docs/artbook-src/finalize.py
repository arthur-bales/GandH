import re, sys
import lib
from lib import *
def toc_html():
    rows=''
    for num,title,n,sub in lib.CHAPTERS:
        rows+=f'<div class="tocrow"><span class="tn">{num:02d}</span><span class="tt">{title}<small>{sub}</small></span><span class="tp">{n:02d}</span></div>'
    return rows
def finalize(out='index.html'):
    toc=f'''<div class="kick">Sommaire</div><h1 style="margin-bottom:6mm">Sommaire</h1>
<style>.tocgrid{{columns:2;column-gap:12mm}}.tocrow{{display:flex;align-items:baseline;gap:4mm;padding:2.2mm 0;border-bottom:.25mm dotted var(--line);break-inside:avoid}}.tn{{font-family:Pixelify;font-size:15pt;color:var(--red);width:9mm}}.tt{{flex:1;font-family:Fraunces;font-weight:700;font-size:11.5pt;color:var(--ink)}}.tt small{{display:block;font-family:Inter;font-weight:400;font-size:7pt;color:var(--mut);margin-top:.6mm}}.tp{{font-family:Pixelify;font-size:12pt;color:var(--ink2)}}</style>
<div class="tocgrid">{toc_html()}</div>'''
    sec=f'<section class="page "><div class="hd"><span><b>Georges &amp; Harley Adventures</b> &nbsp;·&nbsp; Game Artbook</span><span>Sommaire</span></div><div class="ft"><span>Document de préproduction · v1.0 · 4 décembre 2026</span><span class="n">03</span></div><div class="body">{toc}</div></section>'
    pages=list(lib.PAGES); pages[2]=sec
    doc='<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>GAME ARTBOOK — Georges &amp; Harley Adventures</title><style>'+lib.CSS+'</style></head><body>'+''.join(pages)+'</body></html>'
    def rep(m):
        k=m.group(1); return f'{lib.KEYS[k]:02d}' if k in lib.KEYS else '??'
    doc=re.sub(r'§(\w+)§',rep,doc)
    open(out,'w').write(doc)
    miss=set(re.findall(r'§(\w+)§',''.join(pages)))-set(lib.KEYS)
    if miss: print('MISSING KEYS',miss)
