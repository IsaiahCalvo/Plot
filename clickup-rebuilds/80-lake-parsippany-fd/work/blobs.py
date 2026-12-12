import numpy as np, json, math, sys
from PIL import Image
from scipy import ndimage
COL={'R':(230,0,62),'O':(242,99,17),'P':(205,0,252)}
out={}
for f in ['apparatus-fl1','fl2','outside']:
    a=np.asarray(Image.open(f+'.jpeg').convert('RGB')).astype(np.int16)
    mx=a.max(-1);mn=a.min(-1);sat=mx-mn
    items=[]
    for k,c in COL.items():
        dist=np.sqrt(((a-np.array(c))**2).sum(-1))
        m=dist<60
        m=ndimage.binary_opening(m,structure=np.ones((9,9)))
        lab,n=ndimage.label(m)
        # cone: saturated pixels with hue close to color (any lightness)
        for i,sl in enumerate(ndimage.find_objects(lab)):
            h=sl[0].stop-sl[0].start; w=sl[1].stop-sl[1].start
            area=(lab[sl]==i+1).sum()
            if area<600: continue
            cy,cx=ndimage.center_of_mass(lab==i+1)
            items.append(dict(k=k,x=round(cx),y=round(cy),w=w,h=h,area=int(area)))
    out[f]=items
    print(f,len(items))
    for it in items: print('  ',it)
json.dump(out,open('blobs.json','w'),indent=1)
