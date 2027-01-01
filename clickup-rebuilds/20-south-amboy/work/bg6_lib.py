import numpy as np,cv2
S='/tmp/claude-0/-home-user-plot/08031956-55ca-59d3-987a-30d741c4eb76/scratchpad/'
_s=None
def src(x0,y0,x1,y1):
    "source colour (BGR for cv2) at the bg picture's pixel size"
    global _s
    if _s is None: _s=np.load(S+'sa-bg3/src.npy',mmap_mode='r')
    sub=np.array(_s[y0*2:y1*2,x0*2:x1*2])[...,::-1]
    return cv2.resize(sub,(x1-x0,y1-y0),interpolation=cv2.INTER_AREA)
def pair(a,x0,y0,x1,y1,sc=1,b=None):
    g=lambda im:cv2.cvtColor(im[y0:y1,x0:x1],cv2.COLOR_GRAY2BGR)
    parts=[src(x0,y0,x1,y1),g(a)]+([g(b)] if b is not None else [])
    bar=np.full((y1-y0,5,3),(0,0,255),np.uint8); out=parts[0]
    for p in parts[1:]: out=np.hstack([out,bar,p])
    return cv2.resize(out,None,fx=sc,fy=sc,interpolation=cv2.INTER_AREA if sc<1 else cv2.INTER_CUBIC)
