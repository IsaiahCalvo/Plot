# EDC's camera spots and headings off the System Surveyor markup pictures, mapped onto the architect's vector page.
# usage: python3 -I cones.py <dir with markup-1.png, markup-2.png, fit1.txt, fit2.txt>  -> cameras.json in that dir
# Each camera: the disc's centre (the spot), the pink cone's mean direction (heading, degrees clockwise from up on
# the page) and its spread (view angle), from the cone pixels within 260 px of the disc.
import sys, json, math
import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
D = sys.argv[1]
# Disc centres read by markup_img.py; ids from the labels under each disc (CAM-01 ... CAM-06, camera-elements.xlsx).
CAMS = [
    ("CAM-01", 1, 1923.2, 2849.6, "CD53"), ("CAM-02", 1, 1213.9, 526.0, "CD53"), ("CAM-03", 1, 1919.9, 823.6, "CD53"),
    ("CAM-04", 1, 2923.2, 1165.5, "CD53"), ("CAM-05", 1, 1885.9, 989.2, "CD53-E"), ("CAM-06", 2, 2286.9, 2946.4, "CD53-E"),
]
fits = {n: json.loads(open(f'{D}/fit{n}.txt').read().strip().splitlines()[-1]) for n in (1, 2)}
pics = {n: np.asarray(Image.open(f'{D}/markup-{n}.png').convert('RGB')).astype(int) for n in (1, 2)}
out = []
for cid, pg, cx, cy, model in CAMS:
    a = pics[pg]; R = 260
    y0, x0 = int(cy) - R, int(cx) - R
    w = a[y0:y0 + 2 * R, x0:x0 + 2 * R]
    r, g, b = w[..., 0], w[..., 1], w[..., 2]
    cone = (r > 150) & (r - g > 50) & (b > 90) & (g > 60)  # the see-through pink, not the solid red disc
    yy, xx = np.mgrid[-R:R, -R:R]
    d = np.hypot(xx, yy)
    cone &= (d > 60) & (d < R)
    for oid, opg, ox, oy, _ in CAMS:  # a pixel nearer another camera's disc is that camera's cone
        if oid != cid and opg == pg: cone &= d < np.hypot(xx + cx - ox, yy + cy - oy)
    ang = np.degrees(np.arctan2(xx[cone], -yy[cone])) % 360
    v = np.exp(1j * np.radians(ang)); m = v.mean()
    head = math.degrees(math.atan2(m.imag, m.real)) % 360
    dev = (ang - head + 180) % 360 - 180
    spread = float(np.percentile(dev, 97) - np.percentile(dev, 3))
    f = fits[pg]
    px = f['a'] * cx + f['b'] * cy + f['c']; py = f['d'] * cx + f['e'] * cy + f['f']
    out.append({"id": cid, "page": pg, "model": model, "pt": [round(px, 1), round(py, 1)], "heading": round(head),
                "view": round(spread), "conePixels": int(cone.sum())})
    print(out[-1])
json.dump(out, open(f'{D}/cameras.json', 'w'), indent=1)
