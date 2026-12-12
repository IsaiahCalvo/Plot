# Fort Lee BOE annex scans: take the owner's marks and the aerial ground off, keep the plan.
# Removes only: aerial photo outside the building, grid lines and grid labels, PROOF watermark,
# pen marks (S / L circles, legend, address), red shut-off stamps, numbered discs, paint specks.
import numpy as np, cv2, sys
from PIL import Image
D='/tmp/claude-0/-home-user-plot/08031956-55ca-59d3-987a-30d741c4eb76/scratchpad/bgB/fl/'
E=lambda k: cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(k,k))
def fill(m):
    p=cv2.copyMakeBorder(m.astype(np.uint8),1,1,1,1,cv2.BORDER_CONSTANT,value=0)
    cv2.floodFill(p,None,(0,0),2); return (p[1:-1,1:-1]!=2).astype(np.uint8)
def load(n):
    a=np.array(Image.open(D+f'src-{n}.png').convert('RGB'))
    hsv=cv2.cvtColor(a,cv2.COLOR_RGB2HSV); return a,hsv
def colour(hsv):
    H,Sa,V=hsv[...,0],hsv[...,1],hsv[...,2]
    yellow=((H>=27)&(H<=35)&(Sa>50)&(V>215)).astype(np.uint8)
    green=((H>=48)&(H<=68)&(Sa>70)&(V>90)).astype(np.uint8)
    blue=((H>95)&(H<130)&(Sa>70)).astype(np.uint8)
    red=(((H>=168)|(H<=7))&(Sa>110)&(V>120)).astype(np.uint8)
    return yellow,green,blue,red
def footprint(a,hsv):
    yellow,green,blue,red=colour(hsv)
    mn=a.min(2)
    white=(mn>225).astype(np.uint8)
    core=cv2.morphologyEx(white,cv2.MORPH_OPEN,E(15))
    k,l,st,c=cv2.connectedComponentsWithStats(core)
    keep=np.zeros_like(core)
    for i in range(1,k):
        x,y,w,h,ar=st[i]
        if ar>1500 and x>40 and y>50 and x+w<1240 and y+h<1630: keep[l==i]=1
    yg=cv2.morphologyEx(yellow|green,cv2.MORPH_OPEN,E(7))
    seed=cv2.morphologyEx(keep|yg,cv2.MORPH_CLOSE,E(45))
    seed=cv2.morphologyEx(fill(seed),cv2.MORPH_OPEN,E(25))
    k,l,st,c=cv2.connectedComponentsWithStats(seed)
    s2=np.zeros_like(seed)
    for i in range(1,k):
        if st[i][4]>1500: s2[l==i]=1
    # grow to the outer wall: plan-coloured pixels near the seed, joined across the thin wall lines
    near=cv2.dilate(s2,E(61))
    planpx=((mn>212)|(yellow>0)|(green>0)|(blue>0)).astype(np.uint8)&near
    m=cv2.morphologyEx(planpx|s2,cv2.MORPH_CLOSE,E(7))
    m=cv2.morphologyEx(m,cv2.MORPH_OPEN,E(9))     # drops the grid-line stubs
    k,l,st,c=cv2.connectedComponentsWithStats(m)
    out=np.zeros_like(m)
    for i in range(1,k):
        if (s2[l==i]).any(): out[l==i]=1
    out=fill(out)
    return out
if __name__=='__main__':
    for n in (1,2):
        a,hsv=load(n); m=footprint(a,hsv)
        np.save(D+f'F{n}.npy',m)
        v=a.copy(); cnt,_=cv2.findContours(m,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE)
        cv2.drawContours(v,cnt,-1,(255,0,255),1)
        Image.fromarray(v).rotate(90,expand=True).resize((3300,2550),Image.NEAREST).crop((300,300,3100,2500)).save(D+f'mask{n}.png')
