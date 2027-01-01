# South Amboy ES bg4 (Nov 10, look pass 12): es-bg3 with the Partial Ground Floor's rub-out blotches undone.
#  (1) Left of "Rm 3" an earlier round wiped white over the sketch's own handwriting ("Main office", "Principal").
#      The source page (es-sensors-layout.pdf at 600 dpi, same pixel grid) has no Survey mark there, so its pixels
#      go back through bg3's own tone step. Darken only.
#  (2) Under the Survey's see-through grey tag box (NODE-008) the sketch's lines show through the box in the source:
#      what is darker than the box's own grey prints as ink. The opaque NODE icon above it stays white.
# Usage: build_es_bg4.py es-bg3.png srcregion.png X0 Y0 out.png out.pdf   (srcregion = pdftoppm -r 600 -x X0 -y Y0 ...)
import numpy as np, cv2, sys
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
a = cv2.imread(sys.argv[1], 0); s = cv2.imread(sys.argv[2]); X0, Y0 = int(sys.argv[3]), int(sys.argv[4]); out = a.copy()
g = cv2.cvtColor(s, cv2.COLOR_BGR2GRAY); hsv = cv2.cvtColor(s, cv2.COLOR_BGR2HSV)
lut = np.clip((np.arange(256) - 60) * 255.0 / (215 - 60), 0, 255).astype(np.uint8)
for (x0, y0, x1, y1) in [(3990, 2700, 4350, 2905)]:                      # (1) page px
    sub = g[y0 - Y0:y1 - Y0, x0 - X0:x1 - X0]; col = hsv[y0 - Y0:y1 - Y0, x0 - X0:x1 - X0, 1] > 60
    t = lut[sub]; t[col] = 255                                           # a coloured Survey pixel is never put back
    out[y0:y1, x0:x1] = np.minimum(out[y0:y1, x0:x1], t)
for (x0, y0, x1, y1) in [(4566, 2892, 4816, 2978)]:                      # (2) the tag box, page px
    sub = g[y0 - Y0:y1 - Y0, x0 - X0:x1 - X0].astype(np.float32); g0 = float(np.median(sub))
    al = np.clip((g0 - 14 - sub) / 22, 0, 1); print('tag box grey', g0, 'ink px', int((al > 0.5).sum()))
    m = (al > 0.5).astype(np.uint8)                                      # keep straight line pieces only: the rims of the tag's white letters are not the sketch
    keep = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((1, 17), np.uint8)) | cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((17, 1), np.uint8))
    keep = cv2.dilate(keep, np.ones((3, 3), np.uint8)) & m
    out[y0:y1, x0:x1] = np.minimum(out[y0:y1, x0:x1], (255 * (1 - al * keep)).astype(np.uint8))
cv2.imwrite(sys.argv[5], out)
Image.fromarray(out).save(sys.argv[6], 'PDF', resolution=600.0, quality=92)
