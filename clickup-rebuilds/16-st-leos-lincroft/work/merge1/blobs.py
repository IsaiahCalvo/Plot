import cv2,numpy as np,sys
W='/tmp/claude-0/-home-user/08031956-55ca-59d3-987a-30d741c4eb76/scratchpad/leos/run/'
def diff(a,b):
    d=cv2.absdiff(cv2.GaussianBlur(a,(0,0),1.2),cv2.GaussianBlur(b,(0,0),1.2)).max(2)
    return d
def grad(a):
    g=cv2.GaussianBlur(a,(0,0),1.0).astype(np.float32)
    gx=cv2.Sobel(g,cv2.CV_32F,1,0); gy=cv2.Sobel(g,cv2.CV_32F,0,1)
    return np.sqrt(gx**2+gy**2).max(2)
def classify(a,b,thr=22):
    d=diff(a,b); m=(d>thr).astype(np.uint8)
    m=cv2.morphologyEx(m,cv2.MORPH_OPEN,np.ones((3,3),np.uint8))
    m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((5,5),np.uint8))
    n,lab,st,_=cv2.connectedComponentsWithStats(m,connectivity=8)
    ga,gb=grad(a),grad(b); res=[]
    for i in range(1,n):
        if st[i,4]<40: continue
        x,y,w,h,ar=st[i]; x0,y0=max(x-3,0),max(y-3,0); sub=(lab[y0:y+h+3,x0:x+w+3]==i).astype(np.uint8)
        ring=cv2.dilate(sub,np.ones((5,5),np.uint8))-cv2.erode(sub,np.ones((3,3),np.uint8))
        ea=ga[y0:y+h+3,x0:x+w+3][ring>0].mean(); eb=gb[y0:y+h+3,x0:x+w+3][ring>0].mean()
        res.append((i,x,y,w,h,ar,ea,eb))
    return lab,res
if __name__=='__main__':
    k,i,j=sys.argv[1],int(sys.argv[2]),int(sys.argv[3])
    a=cv2.imread(W+'%s-s%d.png'%(k,i)); b=cv2.imread(W+'%s-s%d.png'%(k,j))
    lab,res=classify(a,b)
    va=a.copy(); vb=b.copy()
    for (n,x,y,w,h,ar,ea,eb) in res:
        r=ea/(eb+1e-6); col=(0,0,255) if r>1.25 else ((255,0,0) if r<0.8 else (0,255,255))
        cs,_=cv2.findContours((lab==n).astype(np.uint8),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE)
        for v in (va,vb): cv2.drawContours(v,cs,-1,col,2)
        if ar>300: print(n,x,y,w,h,ar,round(ea,1),round(eb,1),'A' if r>1.25 else ('B' if r<0.8 else '?'))
    cv2.imwrite(W+'dbg-%s-%d%d-a.png'%(k,i,j),va); cv2.imwrite(W+'dbg-%s-%d%d-b.png'%(k,i,j),vb)
