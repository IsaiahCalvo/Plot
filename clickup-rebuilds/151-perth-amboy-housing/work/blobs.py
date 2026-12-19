import fitz, sys, numpy as np
from scipy import ndimage
d=fitz.open(sys.argv[1]); DPI=150; s=DPI/72
for p in d:
    pm=p.get_pixmap(dpi=DPI); a=np.frombuffer(pm.samples,np.uint8).reshape(pm.h,pm.w,pm.n)[:,:,:3].astype(int)
    dark=(a.max(axis=2)<90)
    lab,n=ndimage.label(dark)
    out=[]
    for i,sl in enumerate(ndimage.find_objects(lab),1):
        h=sl[0].stop-sl[0].start; w=sl[1].stop-sl[1].start
        if not(7<=h<=26 and 7<=w<=26): continue
        m=(lab[sl]==i); fill=m.sum()/(h*w)
        filled=ndimage.binary_fill_holes(m).sum()
        hole=(filled-m.sum())/max(filled,1)
        cy=(sl[0].start+sl[0].stop)/2/s; cx=(sl[1].start+sl[1].stop)/2/s
        if 0.6<h/w<1.6 and fill>0.45:
            out.append((p.number,round(cx,1),round(cy,1),w,h,round(fill,2),round(hole,2)))
    for o in out: print(*o)
