# The three plan pictures under EDC's design page 7: lower.png (B01), second.png (B02), aerial.png (B03).
# The page draws each image flipped top to bottom (its matrix has a negative height), so the saved pixels are flipped back.
# usage: python3 extract.py orig/design.pdf <out dir>
import sys, pymupdf
from PIL import Image
d = pymupdf.open(sys.argv[1]); out = sys.argv[2]
for xref, name in ((46, 'lower'), (58, 'second'), (62, 'aerial')):
    pm = pymupdf.Pixmap(d, xref)
    if pm.n - pm.alpha > 3: pm = pymupdf.Pixmap(pymupdf.csRGB, pm)
    pm.save(f'{out}/{name}.png')
    Image.open(f'{out}/{name}.png').transpose(Image.FLIP_TOP_BOTTOM).save(f'{out}/{name}.png')
    print(name, pm.width, pm.height)
