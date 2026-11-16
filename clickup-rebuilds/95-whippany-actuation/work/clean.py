# Floor plan picture (xref 5) alone, flipped upright (stored with d<0); the door photo inset and EDC marks stay off.
import pymupdf as fitz, io
from PIL import Image, ImageOps
d=fitz.open('../originals/design.pdf'); pix=fitz.Pixmap(d,5)
if pix.alpha: pix=fitz.Pixmap(pix,0)
if pix.n<3: pix=fitz.Pixmap(fitz.csRGB,pix)
im=ImageOps.flip(Image.frombytes('RGB',(pix.width,pix.height),pix.samples)); im.save('clean.png'); print(im.size)
im.resize((im.width//3,im.height//3)).save('clean_s.png')
