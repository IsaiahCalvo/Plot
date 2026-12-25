# Clean plan per floor: the raster plan (stored upside down) plus the room names (ArialNarrow text), no doors, tags, IDF boxes or callouts.
import pymupdf as fitz, io
from PIL import Image, ImageOps
d=fitz.open('../originals/design.pdf'); R=fitz.Rect(407.59,197.48,2022.65,1242.52)
XR={0:53,1:59,2:62}
n=fitz.open()
for i,x in XR.items():
    p=d[i]; q=n.new_page(width=R.width,height=R.height)
    pix=fitz.Pixmap(d,x)
    if pix.alpha: pix=fitz.Pixmap(pix,0)
    im=ImageOps.flip(Image.frombytes('RGB',(pix.width,pix.height),pix.samples))
    b=io.BytesIO(); im.save(b,'JPEG',quality=88); q.insert_image(q.rect,stream=b.getvalue())
    for bl in p.get_text('dict',clip=R)['blocks']:
        for l in bl.get('lines',[]):
            dx,dy=l['dir']; rot={(1,0):0,(0,-1):90,(-1,0):180,(0,1):270}.get((round(dx),round(dy)),0)
            for s in l['spans']:
                if not s['font'].startswith('ArialNarrow') or not s['text'].strip(): continue
                o=fitz.Point(s['origin'])-R.tl
                q.insert_text(o,s['text'],fontsize=s['size']*0.95,fontname='helv',rotate=rot,color=(0,0,0))
n.save('clean.pdf',garbage=3,deflate=True)
for i in range(len(n)): n[i].get_pixmap(dpi=36).save(f'clean{i}.png')
