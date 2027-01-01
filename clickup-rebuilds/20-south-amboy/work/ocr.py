# OCR the Survey layout's burned-in raster (labels like ELOK-051 / NDEB).
# usage: python3 ocr.py <image.jpg> <out.json>
import sys, json
from rapidocr_onnxruntime import RapidOCR
from PIL import Image
import numpy as np
Image.MAX_IMAGE_PIXELS = None
im = Image.open(sys.argv[1]).convert('RGB'); W, H = im.size
eng = RapidOCR()
import os
T, O, S = 3000, 400, float(os.environ.get('S','2'))  # tile, overlap, downscale
OFF=int(os.environ.get('OFF','0'))
out = []
for y0 in range(-OFF if OFF else 0, H, T - O):
    for x0 in range(-OFF if OFF else 0, W, T - O):
        y0=max(0,y0); x0=max(0,x0)
        c = im.crop((x0, y0, min(W, x0 + T), min(H, y0 + T)))
        c = c.resize((max(1, int(c.width / S)), max(1, int(c.height / S))))
        r, _ = eng(np.array(c))
        for b, t, s in (r or []):
            xs = [p[0] for p in b]; ys = [p[1] for p in b]
            out.append({'t': t, 's': float(s), 'x0': x0 + min(xs) * S, 'y0': y0 + min(ys) * S,
                        'x1': x0 + max(xs) * S, 'y1': y0 + max(ys) * S})
json.dump({'W': W, 'H': H, 'items': out}, open(sys.argv[2], 'w'))
print(len(out))
