# Pull the System Surveyor markup picture off each page of camera-markup.pdf and find EDC's camera icons
# (the red-pink discs) in it. usage: python3 -I markup_img.py camera-markup.pdf <out dir>
# Writes <out>/markup-<page>.png (the full picture) and prints each red blob's centre in picture pixels.
import sys, pymupdf
from PIL import Image
import numpy as np
from scipy import ndimage
d = pymupdf.open(sys.argv[1]); out = sys.argv[2]
for n, p in enumerate(d, 1):
    big = max(p.get_image_info(xrefs=True), key=lambda i: i['width'] * i['height'])
    pix = pymupdf.Pixmap(d, big['xref'])
    if pix.n > 3: pix = pymupdf.Pixmap(pymupdf.csRGB, pix)
    f = f'{out}/markup-{n}.png'; pix.save(f)
    a = np.asarray(Image.open(f).convert('RGB')).astype(int)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    red = (r > 170) & (g < 90) & (b < 120)
    lab, k = ndimage.label(red)
    print('page', n, 'picture', pix.width, pix.height, 'bbox', [round(v, 1) for v in big['bbox']])
    for i, sl in enumerate(ndimage.find_objects(lab), 1):
        area = int((lab[sl] == i).sum())
        if area < 150: continue
        cy, cx = ndimage.center_of_mass(lab == i)
        print(f'  blob {cx:7.1f} {cy:7.1f} area {area} box {sl[1].start}-{sl[1].stop} x {sl[0].start}-{sl[0].stop}')
