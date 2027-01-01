# One clean plan per school: the plan picture as placed (stored upside down), plus marker spots as fractions of it.
import pymupdf as fitz, json, io
from PIL import Image, ImageOps
d=fitz.open('../originals/design.pdf')
XREF={0:6,1:44}; out={}
for i,x in XREF.items():
    p=d[i]; info=[k for k in p.get_image_info(xrefs=True) if k['xref']==x][0]; R=fitz.Rect(info['bbox'])
    pix=fitz.Pixmap(d,x); im=ImageOps.flip(Image.frombytes('RGB',(pix.width,pix.height),pix.samples))
    b=io.BytesIO(); im.save(b,'JPEG',quality=90)
    n=fitz.open(); q=n.new_page(width=R.width,height=R.height); q.insert_image(q.rect,stream=b.getvalue()); n.save(f'plan-{i}.pdf',deflate=True)
    q.get_pixmap(dpi=36).save(f'plan-{i}.png')
    marks=[]
    for w in p.get_text('words'):
        t=w[4]; c=((w[0]+w[2])/2,(w[1]+w[3])/2)
        if not R.contains(fitz.Point(c)): continue
        if t.startswith('PA-') or t=='PA':
            marks.append(dict(t=t,u=round((c[0]-R.x0)/R.width,4),v=round((c[1]-R.y0)/R.height,4),h=round(w[3]-w[1],1)))
    out[i]=dict(w=R.width,h=R.height,marks=marks); print(i,R,marks)
json.dump(out,open('spots.json','w'),indent=1)
