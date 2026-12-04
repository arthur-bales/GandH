import json, os, glob, shutil
from PIL import Image
import numpy as np
R='/home/user/GandH/'; O='img/'
S='/tmp/claude-0/s/697959656245/scratchpad/shots/'
def jpg(src,dst,w=1920,q=86):
    im=Image.open(src).convert('RGB'); 
    if im.width>w: im=im.resize((w,int(im.height*w/im.width)),Image.LANCZOS)
    im.save(O+dst,quality=q)
for n in ['title_bg','end_forest','end_trafic','end_road','forest_bg']: jpg(R+f'public/assets/backgrounds/{n}.webp',n+'.jpg')
for n in ['road/bg_mountains','road/bg_hills','road/bg_trees','road/bg_clouds']:
    Image.open(R+f'public/assets/{n}.webp').convert('RGBA').save(O+os.path.basename(n)+'.png')
# screenshots
for f in glob.glob(S+'*.png'):
    jpg(f,os.path.basename(f)[:-4]+'.jpg',1600,84)
# source sheets
for n,d in [('forest/props','src_forest_props'),('forest/platforms','src_forest_platforms'),('road/road_sheet','src_road_sheet'),('forest/traps','src_traps'),('ui/buttons','src_buttons'),('road/villains','src_villains'),('road/house','src_house')]:
    jpg(R+f'art/source/{n}.jpg',d+'.jpg',1600,84)
# transparent sprites: copy & upscale
def up(src,dst,k=2):
    im=Image.open(src).convert('RGBA'); im=im.resize((im.width*k,im.height*k),Image.LANCZOS); im.save(O+dst)
for ch in ['dog','human']:
    for f in glob.glob(R+f'public/assets/characters/{ch}/*.webp'): up(f,os.path.basename(f)[:-5]+'.png',2)
up(R+'public/assets/characters/villain/villain.webp','villain.png',2)
up(R+'public/assets/props/vehicles/trafic.webp','trafic.png',2)
up(R+'public/assets/road/house.webp','house.png',1)
up(R+'public/assets/ui/title_logo.webp','logo.png',1)
for f in glob.glob(R+'public/assets/ui/btn_*.webp'): up(f,os.path.basename(f)[:-5]+'.png',1)
for f in glob.glob(R+'public/assets/props/forest/*.webp'): up(f,'p_'+os.path.basename(f)[:-5]+'.png',2)
for f in glob.glob(R+'public/assets/road/props/*.webp'): up(f,'r_'+os.path.basename(f)[:-5]+'.png',1)
for n in ['road_tile','verge','bump','finish_line','soil']: up(R+f'public/assets/road/{n}.webp','rd_'+n+'.png',1)
up(R+'public/assets/tiles/forest/forest_tiles.webp','forest_tiles.png',1)
# frames of sprite strips
for ch,fw,fh in [('dog',264,228),('human',272,296)]:
    for f in glob.glob(O+f'{ch}_*.png'):
        im=Image.open(f); n=im.width//(fw*2)
        for i in range(n): im.crop((i*fw*2,0,(i+1)*fw*2,fh*2)).save(f[:-4]+f'_f{i}.png')
# villain frames
vm=json.load(open(R+'src/config/generated/road.assets.json'))['villain']; print(vm)
# palettes
def pal(im,k=7):
    a=np.array(im.convert('RGBA')); m=a[...,3]>200; px=a[m][:,:3]
    if len(px)==0: return []
    t=Image.fromarray(px.reshape(-1,1,3).astype('uint8'))
    q=t.quantize(colors=k,method=Image.MEDIANCUT); p=q.getpalette()[:k*3]; cnt=sorted(q.getcolors(),reverse=True)
    out=[]
    for c,i in cnt: out.append((c/len(px),'#%02x%02x%02x'%tuple(p[i*3:i*3+3])))
    return out
P={}
def collect(key,paths,k=8):
    imgs=[Image.open(p).convert('RGBA') for p in paths]
    w=sum(i.width for i in imgs); h=max(i.height for i in imgs)
    c=Image.new('RGBA',(w,h)); x=0
    for i in imgs: c.paste(i,(x,0)); x+=i.width
    P[key]=pal(c,k)
collect('harley',[O+f'dog_idle_f{i}.png' for i in range(6)]+[O+'dog_bark_f1.png'],8)
collect('georges',[O+f'human_idle_f{i}.png' for i in range(6)]+[O+'human_run_f0.png'],8)
collect('villain',[O+'villain.png'],8)
collect('trafic',[O+'trafic.png'],6)
collect('house',[O+'house.png'],7)
collect('props',[O+f'p_{n}.png' for n in ['tree_big','tree_purple','runestone','lantern_green','mushroom_purple_big','door_arch','trap_open','key_gold']],10)
collect('tiles',[O+'forest_tiles.png'],8)
collect('ui',[O+f'btn_{n}.png' for n in ['jump','sniff','dig','bark','pause']],6)
def bgpal(f,k=8):
    im=Image.open(f).convert('RGB').resize((320,180)); return pal(im.convert('RGBA'),k)
P['forest_bg']=bgpal(O+'forest_bg.jpg'); P['title']=bgpal(O+'title_bg.jpg'); P['road']=bgpal(O+'bg_hills.png' if False else O+'end_trafic.jpg')
P['road_bg']=pal(Image.open(O+'bg_mountains.png'),6)+pal(Image.open(O+'bg_hills.png'),6)
json.dump(P,open('palettes.json','w'),indent=1)
for k,v in P.items(): print(k,[c for _,c in v])
