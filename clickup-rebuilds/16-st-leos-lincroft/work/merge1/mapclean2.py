# St Leos round two: CRG emergency map -> plain line drawing, white ground, white corridors.
# Removes: aerial ground, watermarks, grid lines and labels, map colours, map stamps and exit tags, survey marks.
# Colour-fill edges of the map (corridor, stairs, footprint) are kept as a line, since the fill itself is taken out.
import cv2,numpy as np,sys
from mapclean import fillholes,big,gridlines
K=3  # upscale
WIPE={};SCRAP={};EDGEOK={};NOTAG={};INB={}
try:
    from wipes import WIPE,SCRAP,EDGEOK,NOTAG,INB
except ImportError: pass
def linek(L,ang):
    k=np.zeros((L,L),np.uint8); c=L//2; a=np.deg2rad(ang); dx,dy=np.cos(a)*c,np.sin(a)*c
    cv2.line(k,(int(round(c-dx)),int(round(c-dy))),(int(round(c+dx)),int(round(c+dy))),1,1); return k
ANG=list(range(-20,21,2))+list(range(70,111,2))
def run(k,valid=None):
    r=cv2.imread(f'raw-{k}.png'); M=cv2.imread(f'mask-{k}.png',0)>0
    h,w=r.shape[:2]; u8=lambda m:m.astype(np.uint8)
    g=cv2.cvtColor(r,cv2.COLOR_BGR2GRAY).astype(np.float32); hsv=cv2.cvtColor(r,cv2.COLOR_BGR2HSV); H,Sa,V=[hsv[...,i].astype(int) for i in range(3)]
    mn=r.min(2)
    white=(mn>232)&~M
    lgreen=(H>=33)&(H<=55)&(Sa>70)&(V>225)&~M
    sgreen=(H>=33)&(H<=75)&(Sa>95)&(V>150)&~lgreen&~M
    # footprint, as round one
    b0=cv2.morphologyEx(u8(white|lgreen|sgreen),cv2.MORPH_CLOSE,np.ones((7,7),np.uint8))
    base=big(cv2.morphologyEx(b0,cv2.MORPH_OPEN,np.ones((5,5),np.uint8)),5000)
    B=fillholes(cv2.morphologyEx(base,cv2.MORPH_CLOSE,np.ones((15,15),np.uint8)))
    hull=cv2.morphologyEx(B,cv2.MORPH_CLOSE,np.ones((121,121),np.uint8))>0
    Mo=cv2.morphologyEx(u8(M),cv2.MORPH_OPEN,np.ones((17,17),np.uint8))
    n,lab=cv2.connectedComponents(Mo,connectivity=8); near=cv2.dilate(B,np.ones((21,21),np.uint8))>0
    ids=np.unique(lab[near&(lab>0)]); Mt=np.isin(lab,ids)&(lab>0)
    B=fillholes(u8((B>0)|(Mt&hull))); B=cv2.medianBlur(B*255,9)>0
    blue=(r[...,0].astype(int)-r[...,2]>60)&(Sa>60)
    n,lab=cv2.connectedComponents(u8(B),connectivity=8)
    cnt=np.bincount(lab[blue|lgreen],minlength=n); okc=cnt>=200; okc[0]=False; B=okc[lab]
    for (x0,y0,x1,y1) in INB.get(k,[]): B[y0:y1,x0:x1]=True   # Nov 10 merge: a room name that runs wall to wall is inside the building
    blued=cv2.dilate(u8(blue),np.ones((3,3),np.uint8))>0
    red=((H<=14)|(H>=172))&(Sa>110)&(V>120)
    redc=cv2.dilate(fillholes(cv2.morphologyEx(u8(red),cv2.MORPH_CLOSE,np.ones((7,7),np.uint8))),np.ones((7,7),np.uint8))>0
    Md=cv2.dilate(u8(M),np.ones((9,9),np.uint8))>0
    sgc=cv2.morphologyEx(u8(sgreen),cv2.MORPH_CLOSE,np.ones((5,5),np.uint8))
    hole=u8(B&~(b0>0)&~Md&~blued&~redc&~(sgc>0))
    hole=big(cv2.morphologyEx(hole,cv2.MORPH_OPEN,np.ones((9,9),np.uint8)),3000)
    hole=cv2.dilate(hole,np.ones((13,13),np.uint8))>0
    # exit tags and small green markers: green pieces with white lettering inside, or small ones
    anyg=fillholes(cv2.morphologyEx(u8(sgreen),cv2.MORPH_CLOSE,np.ones((5,5),np.uint8)))
    n,lab,st,_=cv2.connectedComponentsWithStats(anyg,connectivity=8)
    wt=(mn>215)&~lgreen
    wcnt=np.bincount(lab[wt],minlength=n); tagid=np.zeros(n,bool)
    for i in range(1,n):
        a=st[i,4]
        if 150<=a<1800 or (wcnt[i]/a>0.10 and a<9000): tagid[i]=True
    speck=(st[:,4]<150)[lab]&(lab>0)
    tags=tagid[lab]
    # a tag joined to a stair: the part round its white lettering
    sg3=cv2.morphologyEx(u8(sgreen),cv2.MORPH_CLOSE,np.ones((3,3),np.uint8))
    let=(fillholes(sg3)>0)&~(sg3>0)&(mn>200)
    let=big(cv2.morphologyEx(u8(let),cv2.MORPH_CLOSE,np.ones((9,9),np.uint8)),40)
    n2,lab2,st2,_=cv2.connectedComponentsWithStats(let,connectivity=8)
    for i in range(1,n2):
        x,y,ww,hh,a=st2[i]
        if ww>hh*4 or hh>ww*4: continue   # a grid line across a stair, not lettering
        x0,y0,x1,y1=max(x-14,0),max(y-14,0),min(x+ww+14,w),min(y+hh+14,h)
        tags[y0:y1,x0:x1]|=anyg[y0:y1,x0:x1]>0
    for (x0,y0,x1,y1) in NOTAG.get(k,[]): tags[y0:y1,x0:x1]=False   # Nov 10 merge: a watermark over the corridor is not an exit tag
    tags=cv2.dilate(u8(tags),np.ones((7,7),np.uint8))>0
    stairs=(~tagid)[lab]&(lab>0)&~tags&~speck
    B=B&~tags; B=big(cv2.morphologyEx(u8(B),cv2.MORPH_OPEN,np.ones((9,9),np.uint8)),3000)>0
    # hand boxes (raw pixels): stamps, tags and cut scraps the rules above miss; each is taken out whole
    wb=np.zeros((h,w),bool)
    for (x0,y0,x1,y1) in WIPE.get(k,[]): tags[y0:y1,x0:x1]=True; wb[y0:y1,x0:x1]=True
    scrap=np.zeros((h,w),bool)   # cut scraps of a word or mark: names and loose ink go, long walls stay
    for (x0,y0,x1,y1) in SCRAP.get(k,[]): scrap[y0:y1,x0:x1]=True
    gx,gy=gridlines(g); print(k,'grid x',gx,'y',gy)
    gl=np.zeros((h,w),bool)
    for x in gx:
        if 0<=x<w: gl[:,max(x-5,0):x+6]=True
    for y in gy:
        if 0<=y<h: gl[max(y-5,0):y+6,:]=True
    # ink
    lowsat=Sa<70
    ink=lowsat&(g<195)&~redc&~tags&~M&B&~hole
    lines=[cv2.morphologyEx(u8(ink),cv2.MORPH_OPEN,linek(45,a)) for a in ANG]
    longl=np.zeros((h,w),bool)
    for l in lines: longl|=l>0
    longl=cv2.dilate(u8(longl),np.ones((3,3),np.uint8))>0
    # grid labels: what is left of the ink near a grid cell middle once long straight walls are set aside
    R=u8(ink&~longl); Rc=cv2.morphologyEx(R,cv2.MORPH_CLOSE,np.ones((9,9),np.uint8))
    lblm=np.zeros((h,w),bool)
    for cx in [(a+b)//2 for a,b in zip(gx[:-1],gx[1:])]:
        for cy in [(a+b)//2 for a,b in zip(gy[:-1],gy[1:])]:
            x0,x1,y0,y1=max(cx-72,0),min(cx+72,w),max(cy-36,0),min(cy+36,h)
            if x1-x0<8 or y1-y0<8: continue
            sub=Rc[y0:y1,x0:x1]; n,lab=cv2.connectedComponents(sub,connectivity=8)
            sx0,sx1,sy0,sy1=max(cx-34-x0,0),max(cx+34-x0,0),max(cy-14-y0,0),max(cy+14-y0,0)
            ids=np.unique(lab[sy0:sy1,sx0:sx1]); ids=ids[ids>0]
            lblm[y0:y1,x0:x1]|=np.isin(lab,ids)
    lblm=cv2.dilate(u8(lblm),np.ones((3,3),np.uint8))>0
    ink&=~(lblm&~longl)
    # put back the thin edge taken from long walls inside labels? no: longl is dilated, walls stay whole
    ink&=~(scrap&~longl)
    removed=(redc|tags|lblm)
    # bridge walls across removed stamps and labels only where both ends line up
    bridge=np.zeros((h,w),bool)
    for a,l in zip(ANG,lines):
        l2=l&u8(ink)
        c=cv2.morphologyEx(l2,cv2.MORPH_CLOSE,linek(111,a))
        bridge|=(c>0)&removed&~ink
    bridge=cv2.dilate(u8(bridge),np.ones((2,2),np.uint8))>0
    bridge&=removed
    aw=np.clip((205-g)/85,0,1)*ink
    aw=np.maximum(aw,bridge*0.9)
    aw*=~(fillholes(u8(stairs))>0)|longl
    an=np.clip((r[...,0].astype(np.float32)-r[...,2]-40)/110,0,1)*~M*~redc*~tags*~scrap
    # stair treads
    asr=np.zeros((h,w),np.float32)
    n,lab=cv2.connectedComponents(u8(stairs),connectivity=8)
    for i in range(1,n):
        m=(lab==i)&sgreen
        if m.sum()<200: continue
        fv=np.percentile(V[m],75); asr[m]=np.clip((fv-V[m]-0.08*fv)/(0.25*fv),0,1)
    asr*=~gl&~tags
    # class map for fill edges: 0 ground, 1 room, 2 corridor, 3 stairs
    cls=np.zeros((h,w),np.uint8); known=np.zeros((h,w),bool)
    cls[white]=1; cls[lgreen]=2; cls[stairs&sgreen]=3
    known=(white|lgreen|(stairs&sgreen))&~gl&~redc&~tags&~M&B&~hole
    cls[~known]=0
    out=~B|hole
    kn2=known|out
    _,lb=cv2.distanceTransformWithLabels(u8(~kn2),cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL)
    ys,xs=np.where(kn2); lut=np.zeros(lb.max()+1,np.uint8); lut[lb[ys,xs]]=cls[ys,xs]
    cls=lut[lb]; cls[out]=0
    cls=cv2.medianBlur(cls,7)
    ok=np.zeros((h,w),bool)
    for (x0,y0,x1,y1) in EDGEOK.get(k,[]): ok[y0:y1,x0:x1]=True
    noedge=cv2.dilate(u8(M|wb|((redc|tags)&~ok)),np.ones((7,7),np.uint8))>0
    if valid is not None: noedge|=~valid
    # ---- compose at K x
    W,Hh=w*K,h*K
    up=lambda a:cv2.resize(a.astype(np.float32),(W,Hh),interpolation=cv2.INTER_CUBIC)
    sharp=lambda a:np.clip((a-0.5)*3+0.5,0,1)
    AW=sharp(up(aw)); AN=sharp(up(an)); AS=sharp(up(asr))
    C=cv2.resize(cls,(W,Hh),interpolation=cv2.INTER_NEAREST); C=cv2.medianBlur(C,17)
    E=np.zeros((Hh,W),bool)
    for c in (0,1,2,3):
        mc=u8(C==c); E|=(cv2.morphologyEx(mc,cv2.MORPH_GRADIENT,np.ones((3,3),np.uint8))>0)
    NE=cv2.resize(u8(noedge),(W,Hh),interpolation=cv2.INTER_NEAREST)>0
    nearink=cv2.dilate(u8(AW>0.4),np.ones((2*K+3,2*K+3),np.uint8))>0
    E&=~NE&~nearink
    E[:K*2,:]=E[-K*2:,:]=False; E[:,:K*2]=E[:,-K*2:]=False
    E=big(u8(E),12*K)
    E=cv2.dilate(E,np.ones((K+1,K+1),np.uint8))>0
    E&=~NE
    Ef=cv2.GaussianBlur(E.astype(np.float32),(0,0),0.8)
    inB=cv2.resize(u8(B&~hole),(W,Hh),interpolation=cv2.INTER_NEAREST)>0
    inBd=cv2.dilate(u8(inB),np.ones((K*2+1,K*2+1),np.uint8))>0
    AN*=inBd; AS*=inB
    dark=np.maximum.reduce([AW*(255-15),AN*(255-70),AS*(255-120),np.clip(Ef*1.3,0,1)*(255-40)])
    O=(255-dark).clip(0,255).astype(np.uint8)
    if valid is not None: O[cv2.resize(u8(~valid),(W,Hh),interpolation=cv2.INTER_NEAREST)>0]=255
    cv2.imwrite(f'new-{k}.png',O)
    cv2.imwrite(f'cls-{k}.png',cls*80)
    return O
if __name__=='__main__':
    for k in sys.argv[1:]: run(k)
