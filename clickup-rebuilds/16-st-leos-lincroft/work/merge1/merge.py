# Merge the designer's layout exports. Base = access control layout (s0). Where the base carries a mark (icon, label, note box, arrow),
# the pixel comes from a camera layout (s1 = 2025-12-15, s2 = parish 2026-03-30) that has no mark there. Only source pixels are used.
# Base marks are found (a) by rule: a difference blob whose outline is an edge in the base and not in s1 (small blobs only), and
# (b) by hand GATE boxes: inside a box every pixel where base differs from s1 counts as a base mark.
# MARKS[k][d] = shapes where donor d itself carries a mark (cone, camera icon, label): never taken from d.
# KEEP boxes: base stays whatever the rule says. Pixels marked in every source go to the residual mask (listed, wiped by the tone step).
import cv2,numpy as np,sys,importlib
sys.path.insert(0,'/tmp/claude-0/-home-user/08031956-55ca-59d3-987a-30d741c4eb76/scratchpad/leos/py')
from blobs import diff,grad
import boxes
W='/tmp/claude-0/-home-user/08031956-55ca-59d3-987a-30d741c4eb76/scratchpad/leos/run/'
def shape_mask(shapes,h,w):
    m=np.zeros((h,w),np.uint8)
    for s in shapes:
        if s[0]=='c': cv2.circle(m,(s[1],s[2]),s[3],1,-1)
        elif s[0]=='p': cv2.fillPoly(m,[np.array(s[1],np.int32)],1)
        else: m[s[1]:s[3],s[0]:s[2]]=1
    return m>0
def dmask(a,b,thr=22,dil=7):
    m=(diff(a,b)>thr).astype(np.uint8)
    m=cv2.morphologyEx(m,cv2.MORPH_OPEN,np.ones((3,3),np.uint8))
    return cv2.dilate(m,np.ones((dil,dil),np.uint8))>0
def run(k):
    S=[cv2.imread(W+'%s-s%d.png'%(k,i)) for i in range(boxes.NS[k])]
    A=S[0]; h,w=A.shape[:2]
    keep=shape_mask(boxes.KEEP.get(k,[]),h,w)
    mk={d:shape_mask(boxes.MARKS.get(k,{}).get(d,[]),h,w) for d in range(1,len(S))}
    G=np.zeros((h,w),bool)
    if boxes.AUTO.get(k,True):
        m=(diff(A,S[1])>22).astype(np.uint8)
        m=cv2.morphologyEx(m,cv2.MORPH_OPEN,np.ones((3,3),np.uint8)); m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((5,5),np.uint8))
        n,lab,st,_=cv2.connectedComponentsWithStats(m,connectivity=8); ga,gb=grad(A),grad(S[1])
        for i in range(1,n):
            x,y,ww,hh,ar=st[i]
            if ar<40 or ar>20000: continue
            x0,y0=max(x-4,0),max(y-4,0); sub=(lab[y0:y+hh+4,x0:x+ww+4]==i).astype(np.uint8)
            ring=cv2.dilate(sub,np.ones((5,5),np.uint8))-cv2.erode(sub,np.ones((3,3),np.uint8))
            ea=ga[y0:y+hh+4,x0:x+ww+4][ring>0].mean(); eb=gb[y0:y+hh+4,x0:x+ww+4][ring>0].mean()
            if ea>1.2*eb: G[y0:y+hh+4,x0:x+ww+4]|=cv2.dilate(sub,np.ones((7,7),np.uint8))>0
    D=[None]+[dmask(A,S[d]) for d in range(1,len(S))]
    for (x0,y0,x1,y1) in boxes.GATE.get(k,[]):
        g=D[1][y0:y1,x0:x1].copy()
        G[y0:y1,x0:x1]|=g
    G&=~keep
    out=A.copy(); used=np.zeros((h,w),np.uint8); left=G.copy()
    for d in range(1,2):
        t=left&~mk[d]
        if d>1: t&=D[d]      # the later donor must differ from the base there, else it carries the same mark
        out[t]=S[d][t]; used[t]=d; left&=~t
    # PGATE boxes (x0,y0,x1,y1,d): base mark pixels in the box come from donor d (used where s1 has a cone and s2 has none)
    for (x0,y0,x1,y1,d) in getattr(boxes,'PGATE',{}).get(k,[]):
        t=np.zeros((h,w),bool); t[y0:y1,x0:x1]=D[d][y0:y1,x0:x1]; t&=(used==0)
        out[t]=S[d][t]; used[t]=d
    # UNTINT boxes (x0,y0,x1,y1,d,alpha,(b,g,r)): the donor has a see-through cone there; its own pixel with the flat cone tint taken back out
    for (x0,y0,x1,y1,d,al,col) in getattr(boxes,'UNTINT',{}).get(k,[]):
        t=np.zeros((h,w),bool); t[y0:y1,x0:x1]=D[d][y0:y1,x0:x1]; t&=(used==0)
        px=(S[d][t].astype(np.float32)-(1-al)*np.array(col,np.float32))/al
        out[t]=np.clip(px,0,255).astype(np.uint8); used[t]=5
    # hand residual boxes: marks no source is free of (forced)
    left=shape_mask(boxes.RESID.get(k,[]),h,w)&(used==0)
    used[left]=9
    cv2.imwrite(W+'%s-merged.png'%k,out); cv2.imwrite(W+'%s-used.png'%k,used); cv2.imwrite(W+'%s-resid.png'%k,left.astype(np.uint8)*255)
    v=out.copy()
    for d,col in ((1,(255,0,255)),(2,(0,140,255)),(5,(255,255,0)),(9,(0,0,255))):
        cs,_=cv2.findContours((used==d).astype(np.uint8),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE); cv2.drawContours(v,cs,-1,col,1)
    cv2.imwrite(W+'%s-mergedv.png'%k,v)
    n,lab,st,_=cv2.connectedComponentsWithStats(left.astype(np.uint8),connectivity=8)
    print(k,'from s1',(used==1).sum(),'from s2',(used==2).sum(),'residual px',int(left.sum()),[tuple(int(v) for v in st[i][:4]) for i in range(1,n) if st[i,4]>30])
if __name__=='__main__':
    for k in sys.argv[1:]: run(k)
