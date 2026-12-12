# Take the owner's old access-control marks off the base plans: coloured markers, their legend and callouts,
# the district title strip and the file-path strip. Same frame, so Device spots stay put.
import pymupdf as fitz, io, numpy as np
from PIL import Image, ImageOps, ImageDraw
d=fitz.open('../originals/design.pdf')
BOX={0:[(0,0,20,621),(840,0,960,621),(575,478,705,578),(65,382,205,402),(170,404,245,422),(195,424,290,442),(755,270,790,285)],
     1:[(0,0,20,638),(860,0,986,638),(555,448,695,548),(530,120,645,138),(455,425,535,442),(345,515,380,530)]}
for i,x in ((0,6),(1,44)):
    p=d[i]; info=[k for k in p.get_image_info(xrefs=True) if k['xref']==x][0]; R=fitz.Rect(info['bbox'])
    pix=fitz.Pixmap(d,x); im=ImageOps.flip(Image.frombytes('RGB',(pix.width,pix.height),pix.samples))
    a=np.asarray(im).astype(int); sat=(a.max(2)-a.min(2))>70; a[sat]=255; im=Image.fromarray(a.astype('uint8'))
    k=pix.width/(960 if i==0 else 986); dr=ImageDraw.Draw(im)
    for b in BOX[i]: dr.rectangle([v*k for v in b],fill=(255,255,255))
    b=io.BytesIO(); im.save(b,'JPEG',quality=90)
    n=fitz.open(); q=n.new_page(width=R.width,height=R.height); q.insert_image(q.rect,stream=b.getvalue()); n.save(f'plan-{i}.pdf',deflate=True)
    q.get_pixmap(dpi=36).save(f'plan-{i}.png')
