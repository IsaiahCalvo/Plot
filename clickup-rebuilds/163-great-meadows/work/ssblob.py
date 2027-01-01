import sys,json,pymupdf as f,numpy as np
from scipy import ndimage
fn,out=sys.argv[1],sys.argv[2]
pg=int(sys.argv[3]) if len(sys.argv)>3 else 0
d=f.open(fn);p=d[pg]
infos=p.get_image_info()
plan=max(infos,key=lambda i:i['width'])
P=f.Rect(plan['bbox'])
# legend icons: small images at x~1428
leg=[i for i in infos if 1420<i['bbox'][0]<1460]
words=p.get_text('words')
res={}
Z=4
pix=p.get_pixmap(matrix=f.Matrix(Z,Z),clip=P);A=np.frombuffer(pix.samples,np.uint8).reshape(pix.h,pix.w,pix.n)[:,:,:3].astype(int)
for li in leg:
    b=f.Rect(li['bbox'])
    row=[w for w in words if abs((w[1]+w[3])/2-(b.y0+b.y1)/2)<6 and w[0]>b.x1]
    name=' '.join(w[4] for w in sorted(row))
    lp=p.get_pixmap(matrix=f.Matrix(8,8),clip=b);la=np.frombuffer(lp.samples,np.uint8).reshape(lp.h,lp.w,lp.n)[:,:,:3].astype(int)
    # dominant saturated colour
    sat=(la.max(2)-la.min(2))>60
    if sat.sum()<50: sat=(la.max(2)<160)&(la.max(2)>60)
    q=(la[sat]//8)*8
    u,c=np.unique(q,axis=0,return_counts=True); col=u[c.argmax()]+4
    m=np.abs(A-col).sum(2)<45
    m=ndimage.binary_opening(m,iterations=1)
    lab,n=ndimage.label(m)
    hits=[]
    for s in ndimage.find_objects(lab):
        h=(s[0].stop-s[0].start)/Z;w=(s[1].stop-s[1].start)/Z
        if 4<h<20 and 4<w<20 and 0.6<h/w<1.6:
            hits.append([round(P.x0+(s[1].start+s[1].stop)/2/Z,1),round(P.y0+(s[0].start+s[0].stop)/2/Z,1),round(w,1),round(h,1)])
    res[name]={'col':col.tolist(),'hits':hits}
    print(name,col.tolist(),len(hits))
json.dump(res,open(out,'w'),indent=0)
