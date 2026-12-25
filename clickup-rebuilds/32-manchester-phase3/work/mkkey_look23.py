"""Manchester key plans (look pass 23).  Made by us from the Visio's whole-floor pictures
(visio/media/image1.bmp = lower level, image2.bmp = upper level): the building's outline, with the
part of the floor the Sheet shows hatched.  Nothing here is on the source as a key plan.
usage: mkkey_look23.py image.png x0,y0,x1,y1 out.png     (box = the Sheet's crop in picture pixels)"""
import sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
K = 2
im = Image.open(sys.argv[1]).convert('L')
x0, y0, x1, y1 = [int(v) for v in sys.argv[2].split(',')]
a = np.array(im.resize((im.width*K, im.height*K), Image.LANCZOS)) < 200
m = nd.binary_closing(np.pad(a, 40), np.ones((25, 25)))[40:-40, 40:-40]
m = nd.binary_fill_holes(m)
m = nd.binary_opening(m, np.ones((9, 9)))
lab, n = nd.label(m); ar = nd.sum(m, lab, range(1, n+1))
m = np.isin(lab, [i+1 for i, v in enumerate(ar) if v > 4000])     # stray labels off
edge = m & ~nd.binary_erosion(m, iterations=9)
out = np.full(m.shape, 255, np.uint8)
yy, xx = np.mgrid[0:m.shape[0], 0:m.shape[1]]
box = np.zeros_like(m); box[y0*K:y1*K, x0*K:x1*K] = True
hatch = ((xx + yy) % 40) < 9
out[m & box & hatch] = 110
out[edge] = 0
o = Image.fromarray(out); d = ImageDraw.Draw(o)
bx = (max(x0*K, 2), max(y0*K, 2), min(x1*K, o.width-3), min(y1*K, o.height-3))
# dashed frame round the part shown
def dash(p, q):
    (ax, ay), (bx_, by) = p, q; L = max(abs(bx_-ax), abs(by-ay)); s = 0
    while s < L:
        e = min(s+36, L); f = lambda t: (ax+(bx_-ax)*t/L, ay+(by-ay)*t/L)
        d.line((*f(s), *f(e)), fill=0, width=8); s += 60
c = [(bx[0], bx[1]), (bx[2], bx[1]), (bx[2], bx[3]), (bx[0], bx[3])]
for i in range(4): dash(c[i], c[(i+1) % 4])
ys, xs = np.where(m); pad = 30
o = o.crop((max(xs.min()-pad, 0), max(min(ys.min(), bx[1])-pad, 0), min(xs.max()+pad, o.width), min(max(ys.max(), bx[3])+pad, o.height)))
o.save(sys.argv[3]); print(o.size)
