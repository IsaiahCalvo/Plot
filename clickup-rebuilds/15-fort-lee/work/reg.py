import pymupdf as fitz, numpy as np, cv2, json
O='/mnt/project-files/clickup-rebuilds/15-fort-lee/originals/'
Z=2.0
out={}
for fl in (0,1):
    a=fitz.open(O+'paging-layout.pdf')[fl].get_pixmap(dpi=int(72*Z))
    b=fitz.open(O+'annex-scans.pdf')[fl].get_pixmap(dpi=int(72*Z))
    A=np.frombuffer(a.samples,np.uint8).reshape(a.h,a.w,a.n)[:,:,:3].copy()
    B=np.frombuffer(b.samples,np.uint8).reshape(b.h,b.w,b.n)[:,:,:3].copy()
    ga=cv2.cvtColor(A,cv2.COLOR_RGB2GRAY); gb=cv2.cvtColor(B,cv2.COLOR_RGB2GRAY)
    orb=cv2.ORB_create(8000)
    ka,da=orb.detectAndCompute(ga,None); kb,db=orb.detectAndCompute(gb,None)
    m=cv2.BFMatcher(cv2.NORM_HAMMING,crossCheck=True).match(da,db)
    m=sorted(m,key=lambda x:x.distance)[:1500]
    pa=np.float32([ka[x.queryIdx].pt for x in m]); pb=np.float32([kb[x.trainIdx].pt for x in m])
    M,inl=cv2.estimateAffinePartial2D(pa,pb,ransacReprojThreshold=3)
    print(fl,'inliers',int(inl.sum()),M)
    # find icons: magenta (SPK CSD) / red (SPT15A) / blue node
    hsv=cv2.cvtColor(A,cv2.COLOR_RGB2HSV)
    res=[]
    for name,(lo,hi) in {'magenta':((140,120,120),(165,255,255)),'red':((170,150,120),(180,255,255)),'blue':((100,150,100),(115,255,200))}.items():
        mask=cv2.inRange(hsv,np.array(lo),np.array(hi))
        n,lab,st,cen=cv2.connectedComponentsWithStats(mask)
        for i in range(1,n):
            if st[i,4]>150:
                c=cen[i]; s=M@np.array([c[0],c[1],1])
                res.append((name,int(st[i,4]),[round(c[0]/Z,1),round(c[1]/Z,1)],[round(s[0]/Z,1),round(s[1]/Z,1)]))
    for r in res: print(' ',r)
    out[fl]={'M':M.tolist(),'icons':res}
json.dump(out,open('/tmp/claude-0/flw/reg.json','w'))
