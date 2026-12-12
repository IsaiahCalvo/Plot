# Clean each layout picture for an underlay: take out the colored icons, their gray tag boxes and the red notes.
import json, numpy as np
from PIL import Image
W='/mnt/project-files/clickup-rebuilds/24-hazlet/work'; PL='/mnt/project-files/clickup-rebuilds/24-hazlet/plans'
B=json.load(open(W+'/blobs.json'))
boxes={'middle-road':[(300,60,2380,800),(1920,860,2580,1090),(0,1370,420,1610),(900,2740,1500,2900),(1800,2585,2100,2690)]}
extra={'sycamore':[[1314,4018]]}
def fill(a,x0,y0,x1,y1):
    H,Wd=a.shape[:2]; x0,y0=max(0,x0),max(0,y0); x1,y1=min(Wd,x1),min(H,y1)
    ring=np.concatenate([a[max(0,y0-6):y0,x0:x1].reshape(-1,3),a[y1:y1+6,x0:x1].reshape(-1,3)])
    c=np.median(ring,0) if len(ring) else np.array([255,255,255])
    a[y0:y1,x0:x1]=c
for n,v in B.items():
    a=np.asarray(Image.open(f'{W}/{n}-4k.png').convert('RGB')).astype(int)
    sat=a.max(2)-a.min(2)
    a[sat>28]=255
    pts=[b[:2] for L in v['blobs'].values() for b in L]+extra.get(n,[])
    for x,y in pts:
        reg=a[y+25:y+160,x-90:x+90]; g=(reg.mean(2)>110)&(reg.mean(2)<175)&((reg.max(2)-reg.min(2))<15)
        rows=np.where(g.sum(1)>60)[0]; cols=np.where(g.sum(0)>15)[0]
        if len(rows) and len(cols):   # the gray tag box under the icon
            fill(a,x-90+cols.min()-3,y+25+rows.min()-3,x-90+cols.max()+4,y+25+rows.max()+4)
    for (x0,y0,x1,y1) in boxes.get(n,[]): a[y0:y1,x0:x1]=255
    im=Image.fromarray(a.astype('uint8'))
    im.save(f'{PL}/{n}-clean.jpg',quality=88)
    im.resize((im.width//4,im.height//4)).save(f'/tmp/claude-0/-home-user/cf61e378-fafa-535c-99fe-9147da3dc94f/scratchpad/{n}-clean-s.png')
    print(n,len(pts))
