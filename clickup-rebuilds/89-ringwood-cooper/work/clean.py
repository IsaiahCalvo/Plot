# The floor plan scan alone (xref 13), flipped upright (stored upside down: transform d<0). EDC's markup stays off.
import pymupdf as fitz, io
from PIL import Image, ImageOps
d=fitz.open('../originals/map.pdf'); p=d[0]
info=[k for k in p.get_image_info(xrefs=True) if k['xref']==13][0]
pix=fitz.Pixmap(d,13)
if pix.n-pix.alpha<3: pix=fitz.Pixmap(fitz.csRGB,pix)
if pix.alpha: pix=fitz.Pixmap(pix,0)
im=Image.frombytes('RGB',(pix.width,pix.height),pix.samples)
if info['transform'][3]<0: im=ImageOps.flip(im)
im.save('clean.png'); print(im.size, info['bbox'])
im.resize((im.width//4,im.height//4)).save('clean_s.png')
# Customer's blue pen (circles round the doors, "Verkada Door Access points Cooper") and the red dash go to paper white.
import numpy as np
a=np.asarray(im).astype(int); r,g,b=a[...,0],a[...,1],a[...,2]
ink=((b-r>35)&(b-g>10))|((r-g>60)&(r-b>60))
a[ink]=255; im=Image.fromarray(a.astype('uint8')); im.save('clean.png'); im.resize((im.width//4,im.height//4)).save('clean_s.png'); print(int(ink.sum()))
