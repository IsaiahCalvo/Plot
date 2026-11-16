# St Leos: turn a CRG emergency map (map drawn over an aerial photo, with survey marks) into a plain grey plan.
# Removes only: the aerial ground, PROOF/CRG watermarks, grid lines and grid labels, map colours, survey marks. Draws nothing.
import cv2,numpy as np,sys
TEXT=214  # flat ground tone outside the building
def fillholes(m):
    h,w=m.shape; p=cv2.copyMakeBorder(m,1,1,1,1,cv2.BORDER_CONSTANT,value=0); ff=np.zeros((h+4,w+4),np.uint8)
    cv2.floodFill(p,ff,(0,0),2); return ((p[1:-1,1:-1]!=2)).astype(np.uint8)
def big(m,a):
    n,lab,st,_=cv2.connectedComponentsWithStats(m,connectivity=8); keep=np.zeros(n,bool); keep[1:]=st[1:,4]>=a; return keep[lab].astype(np.uint8)
def gridlines(g):
    out=[]
    for ax in (1,0):
        a=g if ax==1 else g.T
        d=a[:,6:-6]-np.maximum(a[:,:-12],a[:,12:])     # lighter than both sides 6 px away
        f=np.r_[np.zeros(6),(d>8).mean(0),np.zeros(6)]
        f=np.convolve(f,np.ones(5)/5,'same'); pk=[]
        for i in np.argsort(-f):
            if f[i]<0.35: break
            if all(abs(i-p)>60 for p in pk): pk.append(int(i))
        pk=sorted(pk)
        if len(pk)>=2:
            dd=np.diff(pk); sp=float(np.median([x/round(x/dd.min()) for x in dd]))
            n0=int(np.floor(pk[0]/sp)); full=[int(round(pk[0]+(i-n0)*sp)) for i in range(-1,int(len(f)/sp)+n0+3)]
            pk=[p for p in full if -sp<p<len(f)+sp]
        out.append(pk)
    return out
def run(k,valid=None,dbg=False):
    r=cv2.imread(f'raw-{k}.png'); M=cv2.imread(f'mask-{k}.png',0)>0
    h,w=r.shape[:2]
    g=cv2.cvtColor(r,cv2.COLOR_BGR2GRAY).astype(np.float32); hsv=cv2.cvtColor(r,cv2.COLOR_BGR2HSV); H,Sa,V=[hsv[...,i].astype(int) for i in range(3)]
    mn=r.min(2)
    white=(mn>232)&~M
    lgreen=(H>=33)&(H<=55)&(Sa>70)&(V>225)&~M            # corridor
    sgreen=(H>=33)&(H<=75)&(Sa>95)&(V>150)&~lgreen&~M    # stairs, exit tags
    b0=cv2.morphologyEx((white|lgreen|sgreen).astype(np.uint8),cv2.MORPH_CLOSE,np.ones((7,7),np.uint8))
    base=big(cv2.morphologyEx(b0,cv2.MORPH_OPEN,np.ones((5,5),np.uint8)),5000)
    B=fillholes(cv2.morphologyEx(base,cv2.MORPH_CLOSE,np.ones((15,15),np.uint8)))
    hull=cv2.morphologyEx(B,cv2.MORPH_CLOSE,np.ones((121,121),np.uint8))>0
    Mo=cv2.morphologyEx(M.astype(np.uint8),cv2.MORPH_OPEN,np.ones((17,17),np.uint8))
    n,lab=cv2.connectedComponents(Mo,connectivity=8); near=cv2.dilate(B,np.ones((21,21),np.uint8))>0
    ids=np.unique(lab[near&(lab>0)]); Mt=np.isin(lab,ids)&(lab>0)
    B=fillholes(((B>0)|(Mt&hull)).astype(np.uint8))
    B=cv2.medianBlur(B*255,9)>0
    blue0=((r[...,0].astype(int)-r[...,2]>60)&(Sa>60))|lgreen
    n,lab=cv2.connectedComponents(B.astype(np.uint8),connectivity=8)
    cnt=np.bincount(lab[blue0],minlength=n); okc=cnt>=200; okc[0]=False; B=okc[lab]
    cv2.imwrite(f'B-{k}.png',B.astype(np.uint8)*255)
    lowsat=Sa<70
    ink=lowsat&(g<195)
    # grid labels (B8, C9 ...) stand at the middle of each grid cell: take out label parts that do not run on out of the box
    gx,gy=gridlines(g)
    print(k,'grid x',gx,'y',gy)
    for cx in [(a+b)//2 for a,b in zip(gx[:-1],gx[1:])]:
        for cy in [(a+b)//2 for a,b in zip(gy[:-1],gy[1:])]:
            x0,x1,y0,y1=max(cx-66,0),min(cx+66,w),max(cy-38,0),min(cy+38,h)
            if x1-x0<8 or y1-y0<8: continue
            sub=ink[y0:y1,x0:x1].astype(np.uint8); n,lab=cv2.connectedComponents(sub,connectivity=8)
            edge=set(lab[0,:])|set(lab[-1,:])|set(lab[:,0])|set(lab[:,-1])
            kill=~np.isin(lab,list(edge))&(lab>0)
            ink[y0:y1,x0:x1]&=~kill
    blue=(r[...,0].astype(int)-r[...,2]>60)&(Sa>60)
    blued=cv2.dilate(blue.astype(np.uint8),np.ones((3,3),np.uint8))>0
    red=((H<=14)|(H>=172))&(Sa>110)&(V>120)
    redc=fillholes(big(cv2.morphologyEx(red.astype(np.uint8),cv2.MORPH_CLOSE,np.ones((5,5),np.uint8)),150))>0   # map signs (AED, shut-offs)
    corr=cv2.morphologyEx(lgreen.astype(np.uint8),cv2.MORPH_CLOSE,np.ones((11,11),np.uint8))>0
    O=np.full((h,w),255,np.float32)
    O[corr]=236
    sg=cv2.morphologyEx(sgreen.astype(np.uint8),cv2.MORPH_CLOSE,np.ones((5,5),np.uint8))>0
    O[sg]=np.clip(g[sg]*0.5+125,0,255)
    O[ink]=np.clip((g[ink]-60)*255/135,0,255)
    O[blued]=np.minimum(O[blued],g[blued]*0.6)
    O[redc]=g[redc]
    bgm=np.where(corr,236,255).astype(np.float32)
    _,lb=cv2.distanceTransformWithLabels(M.astype(np.uint8),cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL)
    ys,xs=np.where(~M); lut=np.full(lb.max()+1,255,np.float32); lut[lb[ys,xs]]=bgm[ys,xs]
    O[M]=lut[lb][M]
    O[~B]=TEXT
    # ground (roof, courtyard) shut in by the building: same flat tone as the ground outside
    Md=cv2.dilate(M.astype(np.uint8),np.ones((9,9),np.uint8))>0
    hole=(B&~(b0>0)&~Md&~blued&~redc&~sg).astype(np.uint8)
    hole=big(cv2.morphologyEx(hole,cv2.MORPH_OPEN,np.ones((9,9),np.uint8)),600)
    hole=cv2.dilate(hole,np.ones((13,13),np.uint8))>0
    O[hole&B&~blued]=TEXT
    # map signs and exit tags that stand outside the building keep their own tone
    tags=fillholes(big(cv2.morphologyEx(((sgreen|red)&~B).astype(np.uint8),cv2.MORPH_CLOSE,np.ones((5,5),np.uint8)),700))>0
    n,lab=cv2.connectedComponents(tags.astype(np.uint8),connectivity=8)
    cut=np.unique(lab[cv2.dilate(M.astype(np.uint8),np.ones((9,9),np.uint8))>0]); tags&=~np.isin(lab,cut)   # a tag half under a survey mark goes whole
    tags&=~B&~M
    O[tags]=np.where(Sa[tags]>70,np.clip(g[tags]*0.75+30,0,255),g[tags])
    if valid is not None: O[~valid]=255
    o=O.clip(0,255).astype(np.uint8)
    cv2.imwrite(f'new-{k}.png',o)
    return o
if __name__=='__main__':
    for k in sys.argv[1:]: run(k)
