# St Leos round 6: put back the parts of room names that sit under the map's see-through grid lines.
# The pixels come from the source picture (raw-<k>.png: the merged layout cut; for f7 the layout page cut).
# The map's grid line is a flat see-through layer (about 70 % at its middle), so the blue of a letter under it
# is the letter's own blue, only paler. Each line's strength is measured across its width on white floor,
# the letter's blue is scaled back by it, and the round-two name rule (blue minus red) then reads it as it
# reads every other letter. Only inside the line bands, only within REACH px of name ink the picture already
# shows. Darken only; no wall, no letter drawn.
import cv2,numpy as np,sys
sys.path.insert(0,'py')
from mapclean import gridlines
K=3; REACH=16; HALF=7; AMID=0.70
SKIP={}
# PUTBACK[k]: (clear box, name box), raw px. In the clear box the picture is replaced by the source's own pixels
# through the round-two tone rules (wall: grey and dark; name: blue); in the name box name ink is only added.
# Used where round two took a wall-to-wall name for the outside and traced a false edge round its first letters.
# NAMEBOX[k]: small names round two printed as specks (letters 6 to 8 px tall in the source). Inside the box the
# source's blue is read with a lower floor and added; darken only.
NAMEBOX={'f7':[(1056,510,1150,568),(1082,570,1175,594),(1056,840,1140,864),(1160,828,1212,854),(438,928,548,1000),(656,982,744,1012)]}
PUTBACK={'f4':[((384,164,417,204),(384,166,426,202))]}
def lines(rr,gx,scale):
    h,w=rr.shape[:2]; g=rr.astype(np.float32).mean(2); mn=rr.min(2)
    for x in gx:
        if x-HALF-4<0 or x+HALF+5>=w: continue
        rows=(mn[:,x-HALF-4]>235)&(mn[:,x+HALF+4]>235)
        if rows.sum()<20: continue
        prof=np.array([np.median(g[rows,x+j]) for j in range(-HALF,HALF+1)])
        dip=255-prof; 
        if dip.max()<12: continue
        al=np.clip(dip/dip.max()*AMID,0,AMID)
        for j in range(-HALF,HALF+1):
            if al[j+HALF]>0.08: scale[:,x+j]=np.maximum(scale[:,x+j],1/(1-al[j+HALF]))
def run(k,src='cur',dst='new'):
    r=cv2.imread('raw-%s.png'%k); cur=cv2.imread('%s-%s.png'%(src,k),0); h,w=r.shape[:2]
    gx,gy=gridlines(cv2.cvtColor(r,cv2.COLOR_BGR2GRAY).astype(np.float32))
    sc=np.ones((h,w),np.float32); lines(r,gx,sc)
    sct=np.ones((w,h),np.float32); lines(np.ascontiguousarray(r.transpose(1,0,2)),gy,sct); sc=np.maximum(sc,sct.T)
    band=sc>1.05
    for (x0,y0,x1,y1) in SKIP.get(k,[]): band[y0:y1,x0:x1]=False
    b,gr,rd=[r[...,i].astype(np.float32) for i in range(3)]
    d=(b-rd)*sc
    cur1=cv2.resize(cur,(w,h),interpolation=cv2.INTER_AREA)
    seed=((b-rd)>60)&(cur1<150)
    near=cv2.dilate(seed.astype(np.uint8),np.ones((2*REACH+1,2*REACH+1),np.uint8))>0
    ok=band&near&(b-gr>8)&(np.abs(gr-rd)*sc<60)
    a=np.clip((d-58)/100,0,1)*ok
    A=cv2.resize(a,(w*K,h*K),interpolation=cv2.INTER_CUBIC); A=np.clip((A-0.5)*3+0.5,0,1)
    new=np.minimum(cur,(255-A*(255-70)).astype(np.uint8))
    hsv=cv2.cvtColor(r,cv2.COLOR_BGR2HSV); g=cv2.cvtColor(r,cv2.COLOR_BGR2GRAY).astype(np.float32)
    up=lambda m:np.clip((cv2.resize(m.astype(np.float32),(w*K,h*K),interpolation=cv2.INTER_CUBIC)-0.5)*3+0.5,0,1)
    AW=up(np.clip((140-g)/50,0,1)*(hsv[...,1]<70)); AN=up(np.clip((b-rd-40)/110,0,1))
    for (cx0,cy0,cx1,cy1),(nx0,ny0,nx1,ny1) in PUTBACK.get(k,[]):
        s=np.s_[cy0*K:cy1*K,cx0*K:cx1*K]; new[s]=(255-np.maximum(AW[s]*240,AN[s]*185)).astype(np.uint8)
        s=np.s_[ny0*K:ny1*K,nx0*K:nx1*K]; new[s]=np.minimum(new[s],(255-AN[s]*185).astype(np.uint8))
    AL=up(np.clip((d-30)/70,0,1)*(b-gr>8))
    for (x0,y0,x1,y1) in NAMEBOX.get(k,[]):
        s=np.s_[y0*K:y1*K,x0*K:x1*K]; new[s]=np.minimum(new[s],(255-AL[s]*185).astype(np.uint8))
    cv2.imwrite('%s-%s.png'%(dst,k),new)
    ch=(new.astype(int)<cur.astype(int)-40); n,lab,st,_=cv2.connectedComponentsWithStats(cv2.dilate(ch.astype(np.uint8),np.ones((45,45),np.uint8)),connectivity=8)
    print(k,'grid',gx,gy,'changed px',int(ch.sum()),'spots',[(int(st[i][0]//3),int(st[i][1]//3),int(st[i][2]//3),int(st[i][3]//3)) for i in range(1,n)])
if __name__=='__main__':
    for k in sys.argv[1:]: run(k)
