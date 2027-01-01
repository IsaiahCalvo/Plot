import cv2,numpy as np,json
W='/tmp/claude-0/-home-user/08031956-55ca-59d3-987a-30d741c4eb76/scratchpad/leos/'
FR={'f2':('ac-036',1815,1598,1518,1115,['cam-016']),'f7':('ac-036',3440,1794,1485,1100,['cam-016']),
    'f4':('ac-015',75,1075,957,974,['cam-007','par-000']),'f5':('ac-015',1403,680,1300,1100,['cam-007','par-000'])}
cache={}
def img(n):
    if n not in cache: cache[n]=cv2.imread(W+'src/%s.png'%n)
    return cache[n]
out={}
for k,(a,x0,y0,w,h,others) in FR.items():
    A=img(a)
    for o in others:
        B=img(o); pts=[]
        for py in range(40,h-200,150):
            for px in range(40,w-200,150):
                t=A[y0+py:y0+py+160,x0+px:x0+px+160]
                if t.std()<25: continue
                # search window +-250
                sx0,sy0=max(x0+px-250,0),max(y0+py-250,0)
                win=B[sy0:sy0+660,sx0:sx0+660]
                res=cv2.matchTemplate(win,t,cv2.TM_CCOEFF_NORMED); _,mx,_,loc=cv2.minMaxLoc(res)
                if mx>0.9: pts.append((x0+px,y0+py,sx0+loc[0],sy0+loc[1],mx))
        p=np.array(pts); d=p[:,2:4]-p[:,0:2]
        M,inl=cv2.estimateAffinePartial2D(p[:,0:2].astype(np.float32),p[:,2:4].astype(np.float32),ransacReprojThreshold=1.0)
        print(k,o,len(p),'shift med',np.median(d,0),'min',d.min(0),'max',d.max(0),'inl',int(inl.sum()),'\n',M)
        out[k+':'+o]=M.tolist()
json.dump(out,open(W+'reg.json','w'))
