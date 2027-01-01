# Clean plan: the floor plan picture as placed on the design page (stored upside down), no markup.
import pymupdf as fitz, io
from PIL import Image, ImageOps
d=fitz.open('../originals/design.pdf'); p=d[0]
R=fitz.Rect(503.39,197.48,1926.85,1242.52)
pix=fitz.Pixmap(d,6)
if pix.alpha: pix=fitz.Pixmap(pix,0)
mode='RGB' if pix.n==3 else 'L'
im=ImageOps.flip(Image.frombytes(mode,(pix.width,pix.height),pix.samples)).convert('RGB')
print(im.size, im.size[0]/R.width)
n=fitz.open(); q=n.new_page(width=R.width,height=R.height)
b=io.BytesIO(); im.save(b,'JPEG',quality=90); q.insert_image(q.rect,stream=b.getvalue())
n.save('clean.pdf',garbage=3,deflate=True); im.resize((im.size[0]//4,im.size[1]//4)).save('c0.png')
