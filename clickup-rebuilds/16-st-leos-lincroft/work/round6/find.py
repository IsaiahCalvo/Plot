import cv2,numpy as np,sys
FR={'f2':(1815,1598,1518,1115,'p3'),'f7':(3440,1794,1485,1100,'p3'),'f4':(75,1075,957,974,'p2'),'f5':(1403,680,1300,1100,'p2')}
def raw(k):
    x0,y0,w,h,p=FR[k]
    if k=='f7': return cv2.imread('src/%s-000.png'%p)[y0:y0+h,x0:x0+w]
    return cv2.imread('%s-merged.png'%k)
if __name__=='__main__':
  for k in sys.argv[1:]:
    r=raw(k); cv2.imwrite('raw-%s.png'%k,r)
    # check registration with layout page
    x0,y0,w,h,p=FR[k]; a=cv2.imread('src/%s-000.png'%p)[y0:y0+h,x0:x0+w]
    print(k,'mean diff vs page cut',np.abs(a.astype(int)-r.astype(int)).mean())
    cur=cv2.imread('cur-%s.png'%k,0); h,w=r.shape[:2]
    cur1=cv2.resize(cur,(w,h),interpolation=cv2.INTER_AREA)
    d=r[...,0].astype(int)-r[...,2]
    blue=(d>22)&(r[...,0]>150)&(r[...,1].astype(int)-r[...,2]<40)   # lenient: also letters under a see-through line
    m=cv2.morphologyEx(blue.astype(np.uint8),cv2.MORPH_CLOSE,np.ones((5,13),np.uint8))
    n,lab,st,_=cv2.connectedComponentsWithStats(m,connectivity=8)
    out=[]
    for i in range(1,n):
        x,y,ww,hh,a=st[i]
        if a<30 or ww>260 or hh>120: continue
        bm=(lab==i)&blue; nb=bm.sum()
        if nb<25: continue
        cov=(cur1[bm]<170).mean()
        out.append((round(float(cov),2),int(x),int(y),int(ww),int(hh),int(nb)))
    out.sort()
    print(k,len(out)); 
    for o in out:
        if o[0]<0.75: print('  ',o)
