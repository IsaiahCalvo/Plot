# Clean aerial (the layout's photo, cropped to the drawn frame) and speaker spots by marker colour.
import pymupdf as fitz, json, math, io
from PIL import Image
d=fitz.open('../originals/layout.pdf'); p=d[0]
info=[k for k in p.get_image_info(xrefs=True) if k['xref']==28][0]; R=fitz.Rect(info['bbox'])
F=fitz.Rect(190,268,1213,890)   # drawn aerial frame on the page
pix=fitz.Pixmap(d,28); im=Image.frombytes('RGB',(pix.width,pix.height),pix.samples)
kx,ky=pix.width/R.width,pix.height/R.height
im=im.crop((int((F.x0-R.x0)*kx),int((F.y0-R.y0)*ky),int((F.x1-R.x0)*kx),int((F.y1-R.y0)*ky)))
b=io.BytesIO(); im.save(b,'JPEG',quality=88)
n=fitz.open(); q=n.new_page(width=F.width,height=F.height); q.insert_image(q.rect,stream=b.getvalue()); n.save('aerial.pdf',deflate=True); q.get_pixmap(dpi=40).save('aerial.png')
COL={(0.35,0.77,0.87):'BDT30A',(0.73,0.67,0.54):'MB8TSLVR',(0.9,0.0,0.24):'SPT30A'}
circ=[]
for dr in p.get_drawings():
    fl=dr.get('fill'); r=dr['rect']
    if fl and 12<r.width<16:
        k=tuple(round(v,2) for v in fl)
        if k in COL and F.contains(r): circ.append((COL[k],(r.x0+r.x1)/2,(r.y0+r.y1)/2))
tags=[(w[4],(w[0]+w[2])/2,(w[1]+w[3])/2) for w in p.get_text('words') if w[4].startswith('SPK-')]
from scipy.optimize import linear_sum_assignment
import numpy as np
M=np.array([[math.dist((c[1],c[2]),(t[1],t[2])) for c in circ] for t in tags]); ri,ci=linear_sum_assignment(M)
out=[]
for i,j in zip(ri,ci):
    (t,tx,ty),m=tags[i],circ[j]
    out.append(dict(tag=t,model=m[0],u=round((m[1]-F.x0)/F.width,4),v=round((m[2]-F.y0)/F.height,4),d=round(math.dist((m[1],m[2]),(tx,ty)),1)))
json.dump(dict(w=F.width,h=F.height,spk=out),open('spots.json','w'),indent=1)
import collections; print(len(circ),collections.Counter(o['model'] for o in out),max(o['d'] for o in out))
for o in sorted(out,key=lambda o:o['u']): print(o)
