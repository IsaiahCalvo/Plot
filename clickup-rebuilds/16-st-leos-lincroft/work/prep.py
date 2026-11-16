import cv2,numpy as np,json
P='/mnt/project-files/clickup-rebuilds/16-st-leos-lincroft/plans/'
jobs={'f2':'school-first','f4':'parish-lower','f5':'parish-first','f7':'school-second'}
off={}
for k,n in jobs.items():
    c=cv2.imread(f'cur-{k}.png'); r=cv2.imread(P+n+'.png')
    h,w=c.shape[:2]
    best=None
    for (py,px) in [(0,0),(h-260,0),(0,w-260),(h-260,w-260),(h//2,w//2-130),(h//3,w//4)]:
        t=c[py:py+250,px:px+250]
        if t.std()<12: continue
        res=cv2.matchTemplate(r,t,cv2.TM_CCOEFF_NORMED); _,mx,_,loc=cv2.minMaxLoc(res)
        cand=(mx,loc[0]-px,loc[1]-py)
        if best is None or cand[0]>best[0]: best=cand
    mx,ox,oy=best; print(k,n,c.shape,r.shape,'offset',ox,oy,'score',round(mx,3))
    rc=np.full_like(c,255); 
    x0,y0=max(ox,0),max(oy,0); x1,y1=min(ox+w,r.shape[1]),min(oy+h,r.shape[0])
    rc[y0-oy:y1-oy,x0-ox:x1-ox]=r[y0:y1,x0:x1]
    cv2.imwrite(f'raw-{k}.png',rc)
    d=cv2.absdiff(rc,c).max(2); m=(d>18).astype(np.uint8)
    m=cv2.morphologyEx(m,cv2.MORPH_OPEN,np.ones((3,3),np.uint8)); m=cv2.dilate(m,np.ones((7,7),np.uint8))
    cv2.imwrite(f'mask-{k}.png',m*255); print('  mask frac',m.mean().round(4), 'valid',(x1-x0,y1-y0))
