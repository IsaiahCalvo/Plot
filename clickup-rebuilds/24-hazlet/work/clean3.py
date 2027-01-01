import json, sys, numpy as np, cv2
W='/mnt/project-files/clickup-rebuilds/24-hazlet/work'
B=json.load(open(W+'/blobs.json'))
# whole-box wipes carried from clean.py/clean2.py (owner's red note block, hand notes on Middle Road)
boxes={'middle-road':[(300,60,2380,800),(1920,860,2580,1090),(0,1370,420,1610),(900,2740,1500,2900),(1800,2585,2100,2690)]}
extra={'sycamore':[[1314,4018]]}
def run(n, post=None):
    a=cv2.imread(f'{W}/{n}-4k.png').astype(int)
    H,Wd=a.shape[:2]
    g=cv2.cvtColor(a.astype(np.uint8),cv2.COLOR_BGR2GRAY).astype(np.float32)
    sat=a.max(2)-a.min(2)
    col=(sat>28).astype(np.uint8)
    # fill closed holes of coloured marks (icon glyphs, note boxes)
    ff=col.copy(); m=np.zeros((H+2,Wd+2),np.uint8)
    pad=cv2.copyMakeBorder(ff,1,1,1,1,cv2.BORDER_CONSTANT,value=0); m=np.zeros((H+4,Wd+4),np.uint8)
    cv2.floodFill(pad,m,(0,0),2); holes=(pad[1:-1,1:-1]==0)
    col=((col>0)|holes).astype(np.uint8)
    col=cv2.dilate(col,np.ones((7,7),np.uint8))
    big=np.zeros((H,Wd),np.uint8)
    pts=[b[:2] for L in B[n]['blobs'].values() for b in L]+extra.get(n,[])
    for x,y in pts:
        reg=a[y+25:y+160,x-95:x+95]; mm=reg.mean(2); gm=(mm>110)&(mm<175)&((reg.max(2)-reg.min(2))<15)
        rows=np.where(gm.sum(1)>60)[0]; cols=np.where(gm.sum(0)>15)[0]
        if len(rows) and len(cols):
            big[y+25+rows.min()-4:y+25+rows.max()+5, x-95+cols.min()-4:x-95+cols.max()+5]=1
    if n=='sycamore': big[4140:4275,1150:1485]=1
    mask=((col>0)|(big>0))
    for (x0,y0,x1,y1) in boxes.get(n,[]): mask[y0:y1,x0:x1]=True
    # paper tone: local max of what is left, taken from the nearest kept pixel
    t=g.copy(); t[mask]=0
    bg=cv2.dilate(t,np.ones((41,41),np.uint8))
    bg=cv2.blur(bg,(9,9))
    _,lab=cv2.distanceTransformWithLabels(mask.astype(np.uint8),cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL)
    ys,xs=np.where(~mask); lut=np.zeros(lab.max()+1,np.float32); lut[lab[ys,xs]]=bg[ys,xs]
    out=g.copy(); fillv=lut[lab]; out[mask]=np.where(fillv[mask]>150,fillv[mask],255)
    for (x0,y0,x1,y1) in boxes.get(n,[]): out[y0:y1,x0:x1]=255
    # bridge walls: a straight run of 40 px or more on both sides of one removed mark, same row or column
    dark=((g<178)&~mask).astype(np.uint8); dark=cv2.morphologyEx(dark,cv2.MORPH_CLOSE,np.ones((5,5),np.uint8))&(~mask).astype(np.uint8)
    nb=0; maskT=cv2.dilate(mask.astype(np.uint8),np.ones((15,15),np.uint8))>0
    for k,kc,ax in ((np.ones((1,40),np.uint8),np.ones((1,220),np.uint8),1),(np.ones((40,1),np.uint8),np.ones((220,1),np.uint8),0)):
        runs=cv2.morphologyEx(dark,cv2.MORPH_OPEN,k)
        cl=cv2.morphologyEx(runs,cv2.MORPH_CLOSE,kc)
        gap=(cl>0)&(runs==0); bad=(gap&~maskT).astype(np.uint8)
        ok=~((cv2.dilate(bad,kc)>0)|(cv2.dilate(bad,kc[::-1,::-1],anchor=(0,0) if False else (-1,-1))>0))
        br=gap&ok
        wall=float(np.median(g[runs>0])) if (runs>0).any() else 60
        out[br]=wall; nb+=int(br.sum())
    if post: out=post(out,g)
    o=out.clip(0,255).astype(np.uint8)
    cv2.imwrite(f'{n}-clean3.png',o)
    cv2.imwrite(f'{n}-clean3-s.jpg',cv2.resize(o,(2000,int(2000*H/Wd)),interpolation=cv2.INTER_AREA))
    print(n,len(pts),o.shape,'bridged px',nb)
    return o
if __name__=='__main__':
    for n in sys.argv[1:]: run(n)
