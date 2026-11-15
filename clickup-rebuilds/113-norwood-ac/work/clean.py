# Clean plan: the architect's sheet picture (stored upside down) cropped to the plan, coloured marks whitened.
# Spots: EDC's tags on the design page mapped into the crop, as fractions.
import pymupdf as fitz, io, json, re, numpy as np
from PIL import Image, ImageOps
d=fitz.open('../originals/design.pdf'); p=d[0]; pix=fitz.Pixmap(d,6)
im=ImageOps.flip(Image.frombytes('RGB',(pix.width,pix.height),pix.samples)); W,H=im.size
X0,Y0,X1,Y1=0,60,2380,1180
im=im.crop((X0,Y0,X1,Y1)); a=np.asarray(im).astype(int); sat=(a.max(2)-a.min(2))>50; a[sat]=255
im=Image.fromarray(a.astype('uint8')); b=io.BytesIO(); im.save(b,'JPEG',quality=88)
k=2131/W; pw,ph=(X1-X0)*k,(Y1-Y0)*k
n=fitz.open(); q=n.new_page(width=pw,height=ph); q.insert_image(q.rect,stream=b.getvalue()); n.save('plan.pdf',deflate=True); q.get_pixmap(dpi=30).save('plan.png')
def uv(x,y):
    px=(x+5)/2131*W; py=(y-154)/1420*H
    return round((px-X0)/(X1-X0),4), round((py-Y0)/(Y1-Y0),4)
spots={}
for w in p.get_text('words'):
    t=w[4]; cx,cy=(w[0]+w[2])/2,(w[1]+w[3])/2
    if cy>1100 or cx>2130: continue
    if re.match(r'^(EXT-\d+|N-\d+|GWE-\d|PIM-\d)$',t) and t not in spots: spots[t]=uv(cx,cy)
# the IDF / ACS rooms (red filled boxes)
for dr in p.get_drawings():
    f=dr.get('fill')
    if f and f[0]>0.85 and f[1]<0.35 and f[2]<0.35 and dr['rect'].width<60 and dr['rect'].y1<1090:
        r=dr['rect']; print('red box',[round(v) for v in r], uv((r.x0+r.x1)/2,(r.y0+r.y1)/2))
spots['px_per_ft']=3.8*k  # 1"=20' on the architect's 36x24 sheet: 76 px/in in the picture
json.dump(dict(w=pw,h=ph,spots=spots),open('spots.json','w'),indent=1); print(round(pw),round(ph),len(spots))
