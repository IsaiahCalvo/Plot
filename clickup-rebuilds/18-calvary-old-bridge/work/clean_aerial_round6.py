# Calvary B01 round 6 (look pass 12). In: the aerial picture out of plans/site-aerial-turned-clean5.pdf (as stored). Out: same size.
# 1. The "PROOF" and "CRG" watermark (letters and the logo's frame bands) on the neighbour's roof and the parking lot:
#    the watermark's own pixels (lighter than the roof round them, found inside two hand-set outlines) are filled with
#    the roof or pavement colour beside them. Not touched: the white floor plan, its walls, every name, the roof units.
#    FILL=white makes plain white patches instead.
# 2. "Sprink.": the letters "Sp" were lost on Nov 10 when grid letter "I30" was taken off. The first picture
#    (plans/site-aerial-turned.pdf) shows the whole word; its letters are put back from there. Nothing is drawn.
# usage: clean_aerial_round6.py <clean5.png> <first.png> <out.png>
import os, sys, numpy as np, cv2
a = cv2.flip(cv2.imread(sys.argv[1]), 0); first = cv2.flip(cv2.imread(sys.argv[2]), 0)   # stored upside down; work as the Sheet shows it
H, Wd = a.shape[:2]
E = lambda k: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))
OY = 1342
T = int(os.environ.get('T', 3)); CL = int(os.environ.get('CL', 25)); DL = int(os.environ.get('DL', 25))
P = lambda pts: np.array([[2 * x, OY + 2 * y] for x, y in pts], np.int32)
zone = np.zeros((H, Wd), np.uint8)
cv2.fillPoly(zone, [P([(385, 255), (450, 195), (515, 125), (585, 95), (655, 95), (655, 150), (605, 220), (535, 265), (470, 330), (425, 305)])], 1)   # PROOF
cv2.fillPoly(zone, [P([(0, 425), (392, 305), (412, 330), (250, 705), (0, 765)])], 1)                                                                 # CRG and its frame
for x0, y0, x1, y1 in [(316, 525, 372, 592), (304, 476, 332, 504), (322, 338, 530, 386), (264, 384, 592, 430)]:                                                            # roof unit, vent, "L Winik &", "Associates Inc."
    zone[OY + 2 * y0:OY + 2 * y1, 2 * x0:2 * x1] = 0
g = cv2.GaussianBlur(cv2.cvtColor(a, cv2.COLOR_BGR2GRAY), (0, 0), 4)
plan = cv2.dilate((a.min(2) >= 250).astype(np.uint8), E(9))
plan = cv2.morphologyEx(plan, cv2.MORPH_OPEN, E(41))
zone &= (1 - cv2.dilate(plan, E(15)))
med = cv2.medianBlur(g, 151)
lit = ((g.astype(np.int16) - med) > T).astype(np.uint8) & zone
lit = cv2.morphologyEx(cv2.morphologyEx(lit, cv2.MORPH_CLOSE, E(CL)), cv2.MORPH_OPEN, E(19))            # roof seams and parking stripes are thin; the watermark's strokes are fat
mask = cv2.dilate(lit, E(DL)) & zone
ring = np.zeros((H, Wd), np.uint8); cv2.ellipse(ring, (2 * 573, OY + 2 * 130), (96, 84), 0, 0, 360, 1, -1)   # the second O, hard against the plan's south wall: set by hand
mask |= ring & (1 - cv2.dilate(plan, E(7)))                          # with the stroke's dark rim
o = a.copy()
if os.environ.get('FILL') == 'white': o[mask > 0] = 255
else:
    k = 4                                                     # fill at a quarter size: the colour beside each stroke, no streaks
    sm = cv2.resize(o, (Wd // k, H // k), interpolation=cv2.INTER_AREA)
    mm = (cv2.resize(mask, (Wd // k, H // k), interpolation=cv2.INTER_AREA) > 0).astype(np.uint8)
    fill = cv2.resize(cv2.inpaint(sm, cv2.dilate(mm, E(3)), 5, cv2.INPAINT_TELEA), (Wd, H), interpolation=cv2.INTER_CUBIC)
    w = cv2.GaussianBlur(mask.astype(np.float32), (0, 0), 3)[..., None]
    o = (o * (1 - w) + fill * w).astype(np.uint8)
# "Sprink.": its letters (blue in the first picture) inside the word's own box, put back as they were
x0, y0, x1, y1 = 279, 1619, 386, 1652
f = first[y0:y1, x0:x1].astype(np.int16)
ink = ((f[..., 0] > f[..., 2] + 40) & (f[..., 0] > f[..., 1] + 40)).astype(np.uint8)
ink = cv2.dilate(ink, E(3))
o[y0:y1, x0:x1][ink > 0] = first[y0:y1, x0:x1][ink > 0]
print('Sprink. pixels', int(ink.sum()))
cv2.imwrite(sys.argv[3].replace('.png', '-mask.png'), mask * 255)
cv2.imwrite(sys.argv[3], cv2.flip(o, 0))
print('watermark pixels', int(mask.sum()))
