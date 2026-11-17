# EDC's pictures from the Mt Holly design, as PNG: each school's aerial and the closet photos.
# usage: python3 -I extract.py design.pdf outdir
import sys, pymupdf
d = pymupdf.open(sys.argv[1]); out = sys.argv[2]
NAMES = {28: 'aerial-brainerd', 33: 'aerial-folwell', 43: 'aerial-holbein',
         35: 'photo-folwell-loc2', 36: 'photo-folwell-loc1', 42: 'photo-holbein-loc1'}
for xref, name in NAMES.items():
    pix = pymupdf.Pixmap(d, xref)
    if pix.n > 3 or pix.alpha: pix = pymupdf.Pixmap(pymupdf.csRGB, pix)
    pix.save(f'{out}/{name}.png')
    print(name, pix.width, pix.height)
