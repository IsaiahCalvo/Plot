# ES bg3: bg2 with loose specks taken off and the ground lifted to white / ink to black. Same pixel size.
import numpy as np, cv2, sys
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
a = np.array(Image.open(sys.argv[1]).convert('L'))
lut = np.clip((np.arange(256) - 60) * 255.0 / (215 - 60), 0, 255).astype(np.uint8)
out = lut[a]
dark = (out < 150).astype(np.uint8)
n, l, st, _ = cv2.connectedComponentsWithStats(dark, connectivity=8)
# a speck: small, and nothing else within 25 px of it
big = np.isin(l, np.where(st[:, 4] > 120)[0][1:]).astype(np.uint8)
nearbig = cv2.dilate(big, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (51, 51)))
k = 0; sm = np.zeros_like(dark)
for i in range(1, n):
    if st[i, 4] <= 120:
        x, y, w, h = st[i, :4]
        if not nearbig[y:y + h, x:x + w].any(): sm[y:y + h, x:x + w] |= (l[y:y + h, x:x + w] == i).astype(np.uint8); k += 1
out[cv2.dilate(sm, np.ones((5, 5), np.uint8)) > 0] = 255
print('specks', k, out.shape)
Image.fromarray(out).save(sys.argv[2], 'PDF', resolution=600.0, quality=90)
Image.fromarray(out).save(sys.argv[3])
