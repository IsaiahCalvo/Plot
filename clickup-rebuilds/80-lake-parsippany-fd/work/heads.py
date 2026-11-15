import numpy as np, json, math
from PIL import Image
from scipy import ndimage
B=json.load(open('blobs.json'))
HUE={'R':344,'O':22,'P':289}
res={}
for f,items in B.items():
    im=Image.open(f+'.jpeg').convert('RGB')
    hsv=np.asarray(im.convert("HSV")).astype(np.float32)
    h=hsv[...,0]*360/255; s=hsv[...,1]; v=hsv[...,2]
    big=max(it['w'] for it in items)
    R=big*6
    rows=[]
    for it in items:
        if it['w']>75 and f!='outside': continue
        x,y=it['x'],it['y']
        x0,y0=max(0,x-R),max(0,y-R)
        hs=h[y0:y+R,x0:x+R]; ss=s[y0:y+R,x0:x+R]
        dh=np.abs(((hs-HUE[it['k']])+180)%360-180)
        m=(dh<14)&(ss>70)
        yy,xx=np.mgrid[y0:y0+m.shape[0],x0:x0+m.shape[1]]
        rr=np.hypot(xx-x,yy-y)
        m&=(rr>it['w']*0.7)&(rr<R)
        lab,n=ndimage.label(ndimage.binary_opening(m,np.ones((5,5))))
        deg=None
        if n:
            sizes=ndimage.sum(np.ones_like(lab),lab,range(1,n+1))
            # choose component touching near the marker: min distance
            best=None
            for i in range(1,n+1):
                if sizes[i-1]<800: continue
                comp=lab==i
                d=rr[comp].min()
                if d<it['w']*1.6 and (best is None or sizes[i-1]>best[1]): best=(i,sizes[i-1])
            if best:
                comp=lab==best[0]
                cx=xx[comp].mean();cy=yy[comp].mean()
                deg=round(math.degrees(math.atan2(cx-x,-(cy-y)))%360)
        rows.append(dict(k=it['k'],px=[x,y],deg=deg))
        print(f,it['k'],x,y,deg)
    res[f]=rows
json.dump(res,open('marks.json','w'),indent=1)
