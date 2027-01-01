# Fort Lee BOE annex scans (annex-scans.pdf, 2 pages): take the owner's marks and the aerial ground
# off and keep the plan. Removed: aerial photo outside the building, grid lines and grid labels,
# PROOF watermark, pen marks (S / L circles, legend, address), red shut-off stamps and leaders,
# numbered entrance discs, paint specks. Nothing is drawn: where a mark lay over the plan the gap is
# bridged along the building's own two wall directions from the pixels on each side of the mark.
import numpy as np, cv2, sys, json
from PIL import Image
sys.path.insert(0,'/tmp/claude-0/-home-user-plot/08031956-55ca-59d3-987a-30d741c4eb76/scratchpad/bgB/code')
from fl_clean import footprint, colour, fill, E
D='/tmp/claude-0/-home-user-plot/08031956-55ca-59d3-987a-30d741c4eb76/scratchpad/bgB/fl/'
M=np.load(D+'M.npy'); Mi=cv2.invertAffineTransform(M)
ANG=np.radians(34.60577490507652)
BX0,BX1,BY0,BY1=472,1582,654,1348          # building outline, squared frame (outer wall line included)
SBPOLY=[(472,1253),(701,1253),(701,1247),(726,1247),(726,1253),(773,1253),(773,1272),(787,1274),(802,1289),(774,1324),(773,1343),(472,1343)]
def sqmask(rects):
    m=np.zeros((2000,2000),np.uint8)
    for x0,y0,x1,y1 in rects: m[y0:y1+1,x0:x1+1]=1
    return m
def back(m): return cv2.warpAffine(m,Mi,(1275,1650),flags=cv2.INTER_NEAREST)
def tosq(m): return cv2.warpAffine(m,M,(2000,2000),flags=cv2.INTER_NEAREST)
def gridlines(a,half=4):
    g=a.min(2).astype(np.float32); m=np.zeros(g.shape,np.uint8); last=None
    for y0 in (200,685,1168):
        pts=[]
        for x in range(40,1200,8):
            col=g[y0-9:y0+10,x:x+8].mean(1); j=int(col.argmax())
            if col[j]>150 and col[j]-np.median(col)>40: pts.append((x+4,y0-9+j))
        pts=np.array(pts); p=np.polyfit(pts[:,0],pts[:,1],1)
        r=pts[:,1]-np.polyval(p,pts[:,0]); ok=abs(r)<2
        if ok.sum()<12: p=np.array([last[0],np.median(pts[:,1]-last[0]*pts[:,0])])
        else: p=np.polyfit(pts[ok,0],pts[ok,1],1)
        last=p
        print('  h',y0,len(pts),int(ok.sum()),np.round(p,4))
        xs=np.arange(1275); ys=np.polyval(p,xs)
        for d in range(-half,half+1): m[np.clip(np.round(ys+d).astype(int),0,1649),xs]=1
    for x0 in (219,701,1181):
        pts=[]
        for y in range(50,1590,8):
            row=g[y:y+8,x0-9:x0+10].mean(0); j=int(row.argmax())
            if row[j]>150 and row[j]-np.median(row)>40: pts.append((y+4,x0-9+j))
        pts=np.array(pts); p=np.polyfit(pts[:,0],pts[:,1],1)
        r=pts[:,1]-np.polyval(p,pts[:,0]); ok=abs(r)<2; p=np.polyfit(pts[ok,0],pts[ok,1],1)
        r=pts[:,1]-np.polyval(p,pts[:,0]); ok=abs(r)<1.5; p=np.polyfit(pts[ok,0],pts[ok,1],1)
        print('  v',x0,len(pts),int(ok.sum()),np.round(p,4))
        ys=np.arange(1650); xs=np.polyval(p,ys)
        for d in range(-half,half+1): m[ys,np.clip(np.round(xs+d).astype(int),0,1274)]=1
    return m
def bridge0(img,mask,stop,ANG=0.0,tmax=170):
    """fill mask pixels from the first clean pixels met along the two wall directions"""
    H,W=mask.shape; ys,xs=np.nonzero(mask); N=len(ys)
    f=img.astype(np.float32); res=[]
    for ang in (ANG,ANG+np.pi/2):
        dx,dy=np.cos(ang),np.sin(ang); ends=[]
        for sgn in (1,-1):
            t_found=np.full(N,np.inf,np.float32); col=np.zeros((N,3),np.float32); todo=np.ones(N,bool)
            for t in range(1,tmax):
                idx=np.nonzero(todo)[0]
                if not len(idx): break
                px=np.round(xs[idx]+sgn*t*dx).astype(int); py=np.round(ys[idx]+sgn*t*dy).astype(int)
                inside=(px>=0)&(px<W)&(py>=0)&(py<H)
                todo[idx[~inside]]=False
                idx=idx[inside]; px=px[inside]; py=py[inside]
                free=mask[py,px]==0
                blocked=free&(stop[py,px]>0)          # a room name is never used as the colour to bridge from
                todo[idx[blocked]]=False
                free&=~blocked
                hit=idx[free]
                # read the colour 2 to 4 steps past the mark's edge (clear of its soft halo) where those are clean
                acc=np.zeros((len(hit),3),np.float32); cnt=np.zeros(len(hit),np.float32)
                for k in (2,3,4):
                    qx=np.round(xs[hit]+sgn*(t+k)*dx).astype(int); qy=np.round(ys[hit]+sgn*(t+k)*dy).astype(int)
                    ok=(qx>=0)&(qx<W)&(qy>=0)&(qy<H); qx=np.clip(qx,0,W-1); qy=np.clip(qy,0,H-1)
                    ok&=mask[qy,qx]==0
                    acc[ok]+=f[qy[ok],qx[ok]]; cnt[ok]+=1
                c=f[py[free],px[free]].copy(); has=cnt>0; c[has]=acc[has]/cnt[has][:,None]
                col[hit]=c; t_found[hit]=t; todo[hit]=False
            ends.append((t_found,col))
        (t1,c1),(t2,c2)=ends
        both=np.isfinite(t1)&np.isfinite(t2); w1=np.where(both,np.where(both,t2,0)/(np.where(both,t1+t2,1)+1e-6),np.where(np.isfinite(t1),1,0))[:,None]
        val=c1*w1+c2*(1-w1)
        diff=np.where(both,np.abs(c1-c2).sum(1),300.0)
        m1,m2=c1.mean(1),c2.mean(1)
        diff[both&(((m1<150)&(m2<150))|((m1>205)&(m2>205)))]=0      # r2: both ends wall-dark, or both paper: they line up
        diff[~np.isfinite(t1)&~np.isfinite(t2)]=9999
        res.append((val,diff))
    (v1,d1),(v2,d2)=res
    lum1,lum2=v1.sum(1),v2.sum(1)
    tie=np.abs(d1-d2)<60
    pick1=np.where(tie,lum1<=lum2,d1<d2)
    val=np.where(pick1[:,None],v1,v2)
    soft=tie&(np.abs(lum1-lum2)<150)          # no wall either way: mean of the two directions
    val[soft]=(v1[soft]+v2[soft])/2
    out=img.copy(); out[ys,xs]=val.clip(0,255).astype(np.uint8)
    return out
def bridge(img,mask,stop):
    """bridge in the squared frame, where every wall runs along a row or a column, and bring only the
    bridged pixels back"""
    sq=cv2.warpAffine(img,M,(2000,2000),flags=cv2.INTER_LINEAR,borderValue=(255,255,255))
    sm=cv2.dilate(cv2.warpAffine(mask,M,(2000,2000),flags=cv2.INTER_NEAREST),np.ones((3,3),np.uint8))
    ss=cv2.warpAffine(stop,M,(2000,2000),flags=cv2.INTER_NEAREST)
    sq=bridge0(sq,sm,ss)
    bk=cv2.warpAffine(sq,Mi,(1275,1650),flags=cv2.INTER_LINEAR,borderValue=(255,255,255))
    out=img.copy(); out[mask>0]=bk[mask>0]; return out
def clean(n,PEN,LABELS,SPECK,DISC=()):
    a=np.array(Image.open(D+f'src-{n}.png').convert('RGB'))
    hsv=cv2.cvtColor(a,cv2.COLOR_RGB2HSV)
    yellow,green,blue,red=colour(hsv)
    auto=footprint(a,hsv); asq=tosq(auto)
    if n==2:
        plan=back(sqmask([(BX0,BY0,BX1,BY1)])); grey=np.zeros_like(plan); sb=None
    else:
        A=sqmask([(1094,BY0,BX1,BY1)])
        extbox=sqmask([(1120,1340,1215,1400)])
        ext=np.zeros((2000,2000),np.uint8); cv2.circle(ext,(1185,1344),49,1,-1)     # r2: south door swing, hinge at the east jamb
        ext[:1345,:]=0; ext[:,1191:]=0
        sbs=np.zeros((2000,2000),np.uint8); cv2.fillPoly(sbs,[np.array(SBPOLY,np.int32)],1)
        sb=back(sbs); extm=back(ext)
        plan=back(A)|extm|sb
        grey=back(sqmask([(BX0+2,BY0+2,1094,BY1-2)]))&(1-plan)
    out=a.copy()
    tone=None
    if grey.any():
        core=cv2.erode(grey,E(31)); px=a[(core>0)&(hsv[...,1]<40)&(hsv[...,2]>110)&(hsv[...,2]<190)]
        tone=np.median(px,0); print('  grey block tone',tone,len(px))
        tone=(255-(255-tone)*0.4).astype(np.uint8)      # same flat block, 60 % lighter so it sits behind the plan
    # everything outside the building to white, the grey block to its own flat tone
    out[(plan|grey)==0]=255
    if tone is not None:
        out[grey>0]=255
        gs=np.load(D+'greysq.npy'); ys_,xs_=np.nonzero(gs)
        top=[(x,np.nonzero(gs[:,x])[0].min()) for x in range(520,1080,4)]
        bot=[(x,np.nonzero(gs[:,x])[0].max()) for x in range(800,1080,4)]
        lef=[(y,np.nonzero(gs[y,:])[0].min()) for y in range(700,1230,4)]
        def fit(pts):
            pts=np.array(pts,float); p=np.polyfit(pts[:,0],pts[:,1],1)
            for _ in range(3):
                r=np.abs(pts[:,1]-np.polyval(p,pts[:,0])); ok=r<=max(1.5,np.median(r)*2); p=np.polyfit(pts[ok,0],pts[ok,1],1)
            return p
        pt,pb,pl=fit(top),fit(bot),fit(lef); print('  roof edge top',np.round(pt,4),'bottom',np.round(pb,4),'left',np.round(pl,4))
        ed=np.zeros((2000,2000),np.uint8)
        cx=(pl[1]+pl[0]*pt[1])/(1-pl[0]*pt[0]); cy=np.polyval(pt,cx)                 # top-left corner
        cv2.line(ed,(int(round(cx)),int(round(cy))),(1096,int(round(np.polyval(pt,1096)))),1,2)
        cv2.line(ed,(int(round(cx)),int(round(cy))),(int(round(np.polyval(pl,1250))),1250),1,2)
        cv2.line(ed,(772,int(round(np.polyval(pb,772)))),(1096,int(round(np.polyval(pb,1096)))),1,2)
        edge=(cv2.warpAffine(ed*255,Mi,(1275,1650),flags=cv2.INTER_LINEAR)>100)&(grey>0)
        out[edge]=45
        # S-B: grey-block pixels left inside the traced outline, and the photo showing through the stair fill
        s=sb>0
        g2=s&(cv2.dilate(auto,E(7))==0)&(hsv[...,1]<45)&(hsv[...,2]>95)&(hsv[...,2]<205)
        out[g2]=255
        H_,S_,V_=hsv[...,0],hsv[...,1],hsv[...,2]
        flat=np.median(a[s&(green>0)&(V_>150)],0).astype(np.uint8)
        lhs=back(sqmask([(478,1262,612,1333)]))>0
        out[lhs&(H_>=33)&(H_<=85)&(S_>45)&(V_>=118)]=flat
        # door swing outside the wall: ground colour around the arc to white
        e=(extm>0)&(back(A)==0); mn0=a.min(2); dk=(mn0<185).astype(np.uint8); thin=dk&(1-cv2.morphologyEx(dk,cv2.MORPH_OPEN,np.ones((8,8),np.uint8)))
        out[e]=255; ee=e&(thin>0); vv=np.clip((mn0.astype(np.float32)-70)*255/125,0,255).astype(np.uint8); out[ee]=np.repeat(vv[ee][:,None],3,1)
        lband=back(sqmask([(468,1250,482,1345)]))>0
        out[lband&(H_>=30)&(H_<=85)&(S_>40)&(V_>=120)]=255
    # marks lying over the plan
    gl=gridlines(a,6)&plan&(a.min(2)>120).astype(np.uint8)      # r2: wall pixels showing through the grid line stay
    H_,S_,V_=hsv[...,0],hsv[...,1],hsv[...,2]
    red=(((H_>=165)|(H_<=8))&(S_>70)&(V_>80)).astype(np.uint8)
    red&=cv2.erode(plan,E(9))                 # r2: the pink paving outside the wall is not a red mark
    rm=cv2.morphologyEx(red,cv2.MORPH_CLOSE,E(7)); rm=cv2.dilate(fill(rm),E(11))
    blue=((H_>95)&(H_<130)&(S_>70)&(V_>45)).astype(np.uint8)&cv2.dilate(plan,E(5))
    bl=cv2.morphologyEx(blue,cv2.MORPH_CLOSE,np.ones((3,3),np.uint8))
    box=np.zeros_like(bl)
    for x0,y0,x1,y1 in PEN: box[y0:y1,x0:x1]=1
    k,l,st,cen=cv2.connectedComponentsWithStats(bl)
    pm=np.zeros_like(bl)                        # pen circles: the blue pieces centred inside the named boxes
    for i in range(1,k):
        if box[int(cen[i][1]),int(cen[i][0])]: pm[l==i]=1
    pm&=box
    if DISC:                                    # a pen circle that touches a room name: a traced disc, squared frame
        dm=np.zeros((2000,2000),np.uint8)
        for cx,cy,r in DISC: cv2.circle(dm,(cx,cy),r,1,-1)
        pm|=bl&back(dm)
    k,l,st,cen=cv2.connectedComponentsWithStats(bl&(1-pm))
    sp=np.zeros_like(bl); text=np.zeros_like(bl)
    for i in range(1,k):
        x,y,w,h,ar=st[i]
        if ar>60 and not any(x<=sx<=x+w and y<=sy<=y+h for sx,sy in SPECK): text[l==i]=1
    near=cv2.dilate(text,E(29))
    for i in range(1,k):                         # small blue bits: a full stop beside a name stays, a speck goes
        x,y,w,h,ar=st[i]
        if text[l==i].any(): continue
        if any(x<=sx<=x+w and y<=sy<=y+h for sx,sy in SPECK) or not near[l==i].any(): sp[l==i]=1
        else: text[l==i]=1
    tprot=cv2.dilate(text,E(7))
    pm=cv2.dilate(pm,E(9))&(1-text); sp=cv2.dilate(sp,E(5))
    gl=gl&(1-cv2.dilate(text,E(9)))             # a grid line through a room name stays as the source has it
    k,l,st,cen=cv2.connectedComponentsWithStats(rm)
    for i in range(1,k):                         # a red fleck on a room name stays with the name
        if st[i][4]<400 and cv2.dilate(text,E(3))[l==i].any(): rm[l==i]=0
    lb=np.zeros_like(bl)
    for x0,y0 in LABELS: lb[y0-4:y0+52,x0-4:x0+35]=1
    mask=(gl|rm|pm|sp|lb)&plan
    out=bridge(out,mask,cv2.dilate(text,E(11)))
    # watermark and paper tone: grey pixels lighter than 225 go to white, darker greys keep their place
    h2=cv2.cvtColor(out,cv2.COLOR_RGB2HSV)
    lows=(h2[...,1]<45)&(plan>0)
    v=out.astype(np.float32); lv=np.clip(v*255.0/225.0,0,255)
    out=np.where(lows[...,None],lv,v).astype(np.uint8)
    # ground colour left in the last few pixels inside the outline
    h2=cv2.cvtColor(out,cv2.COLOR_RGB2HSV); H2,S2,V2=h2[...,0],h2[...,1],h2[...,2]
    rim=(plan>0)&(cv2.erode(plan,E(11))==0)
    if n==1: rim&=~e
    planhue=((H2>=27)&(H2<=35))|((H2>=48)&(H2<=68))|((H2>95)&(H2<130))
    rc=rim&(S2>45)&~planhue                    # pale ground to white, a dark fringe stays as grey beside the wall line
    mnc=out.min(2); g=np.where(mnc>150,255,mnc).astype(np.uint8)
    out[rc]=np.repeat(g[rc][:,None],3,1)
    # paint flecks: tiny coloured bits standing alone on white floor
    keep_=e if n==1 else np.zeros(plan.shape,bool)        # r2: the door swing is not flecks
    col=((S2>28)&(V2>85)&(plan>0)&~keep_&(tprot==0)).astype(np.uint8)      # r2: V guard, a dark wall pixel is never a fleck
    k,l,st,cen=cv2.connectedComponentsWithStats(col)
    white=(out.min(2)>235).astype(np.uint8)
    for i in range(1,k):
        x,y,w,h,ar=st[i]
        if ar>70: continue
        x0,y0,x1,y1=max(x-4,0),max(y-4,0),x+w+4,y+h+4
        ring=(l[y0:y1,x0:x1]!=i)
        if white[y0:y1,x0:x1][ring].mean()>0.9: out[y0:y1,x0:x1][~ring]=255
    # ink flecks left on the corridor fill or the floor: small blue or red bits away from any room name
    h2=cv2.cvtColor(out,cv2.COLOR_RGB2HSV); H2,S2,V2=h2[...,0],h2[...,1],h2[...,2]
    cand=((((H2>95)&(H2<135)&(S2>60))|(((H2>=165)|(H2<=8))&(S2>60)))&(V2>85)&(plan>0)&~keep_&(cv2.dilate(text,E(15))==0)).astype(np.uint8)
    cand=cv2.dilate(cand,np.ones((3,3),np.uint8))
    k,l,st,cen=cv2.connectedComponentsWithStats(cand)
    for i in range(1,k):
        x,y,w,h,ar=st[i]
        if ar>260: continue
        x0,y0,x1,y1=max(x-4,0),max(y-4,0),x+w+4,y+h+4
        me=(l[y0:y1,x0:x1]==i); ring=out[y0:y1,x0:x1][~me]
        if ring.min(1).mean()>120: out[y0:y1,x0:x1][me]=np.median(ring,0).astype(np.uint8)
    return a,out,plan,grey,mask
CFG={1:dict(PEN=[(490,795,600,910),(110,820,230,940),(565,1050,675,1145),(690,395,795,500),(665,1272,755,1375)],LABELS=[(448,904),(448,1387)],SPECK=set()),
     2:dict(PEN=[],DISC=[(1192,853,48),(1186,868,43)],LABELS=[(928,420),(928,903),(446,903),(446,1386),(446,420)],SPECK={(577,792)})}
if __name__=='__main__':
    for n in (1,2):
        print('page',n)
        a,out,plan,grey,mask=clean(n,**CFG[n])
        Image.fromarray(out).save(D+f'clean-{n}.png'); Image.fromarray(a).save(D+f'orig-{n}.png')
        sq=cv2.warpAffine(out,M,(2000,2000),flags=cv2.INTER_CUBIC,borderValue=(255,255,255))
        Image.fromarray(sq[560:1440,400:1700]).save(D+f'cleansq{n}.png')
    import fitz
    d=fitz.open()
    for n in (1,):
        pg=d.new_page(width=612,height=792); pg.insert_image(fitz.Rect(0,0,612,792),filename=D+f'clean-{n}.png'); pg.set_rotation(270)   # the job's copy of the scan is turned 270
    d.save(D+'annex-scans-clean-b01-r2.pdf',deflate=True)
if 0:
    for n in ():
        v=a.copy(); v[mask>0]=(255,0,255)
        Image.fromarray(cv2.warpAffine(v,M,(2000,2000),flags=cv2.INTER_NEAREST)[560:1440,400:1700]).save(D+f'masksq{n}.png')
