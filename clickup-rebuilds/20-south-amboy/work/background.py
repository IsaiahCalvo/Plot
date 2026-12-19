# Clean the Survey raster for use as a Plot background: paint out the old icons and labels, fade to gray,
# write a PDF whose page prints the aerial at 1/16" = 1'-0" (scale from 9 ft parking stalls: ~24 px/ft full res).
import cv2, numpy as np, json, sys
src, devs, out_png, out_pdf = sys.argv[1:5]
a = cv2.imread(src); H, W = a.shape[:2]
dev = json.load(open(devs))
mask = np.zeros((H, W), np.uint8)
for d in dev:
    x, y = int(d['x']), int(d['y'])
    cv2.circle(mask, (x, y), 100, 255, -1)
    cv2.rectangle(mask, (x - 200, y + 70), (x + 200, y + 215), 255, -1)
    if d['kind'] in ('1DR',): cv2.circle(mask, (x + 60, y - 70), 50, 255, -1)  # count badge
# any remaining saturated icon pixels (red signs, crimson squares) plus a margin
b, g, r = [a[:, :, i].astype(int) for i in range(3)]
sat = ((r > 190) & (r - g > 80) & (r - b > 60)).astype(np.uint8) * 255
sat = cv2.morphologyEx(sat, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
sat = cv2.dilate(sat, np.ones((25, 25), np.uint8))
mask = cv2.bitwise_or(mask, sat)
S = 2
sm = cv2.resize(a, (W // S, H // S), interpolation=cv2.INTER_AREA)
ms = cv2.resize(mask, (W // S, H // S), interpolation=cv2.INTER_NEAREST)
clean = cv2.inpaint(sm, ms, 5, cv2.INPAINT_TELEA)
gray = cv2.cvtColor(clean, cv2.COLOR_BGR2GRAY).astype(np.float32)
gray = ((gray - 30) * 255 / (205 - 30)).clip(0, 255)  # white point 205 drops the pink coverage and green path tints
faded = (gray * 0.42 + 255 * 0.58).clip(0, 255).astype(np.uint8)
cv2.imwrite(out_png, faded)
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
Image.open(out_png).convert('L').save(out_pdf, 'PDF', resolution=192.0)  # 12 px/ft at 192 dpi = 1/16" per ft
print(faded.shape)
