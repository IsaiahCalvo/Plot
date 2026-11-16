# bg5: bg4 with everything outside the building outline dropped to white (entrance ovals kept),
# tiny specks inside removed, ground lifted to white / ink to black. Same pixel size as bg4.
import numpy as np, cv2, sys
from PIL import Image
W = sys.argv[1]; FLOOR = sys.argv[2]; OUT = sys.argv[3]
a = np.load(W + 'bg4.npy'); Ht, Wd = a.shape
E = lambda k: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))
coarse = cv2.resize(np.array(Image.open(FLOOR)), (Wd, Ht), interpolation=cv2.INTER_LINEAR) > 127
gate = cv2.dilate(coarse.astype(np.uint8), E(241))
white = ((a >= 248) & (gate > 0)).astype(np.uint8)
white = cv2.morphologyEx(white, cv2.MORPH_OPEN, E(5))          # drop speckle whites of the aerial
cl = cv2.morphologyEx(white, cv2.MORPH_CLOSE, E(13))           # span wall lines
n, l, st, _ = cv2.connectedComponentsWithStats(cl)
big = 1 + int(np.argmax(st[1:, 4])); bld = (l == big).astype(np.uint8)
n, l, st, _ = cv2.connectedComponentsWithStats(1 - bld)        # fill lettering and small leftovers
wedge = np.zeros_like(bld)
for i in range(1, n):                                          # a hole off the floor is roof shadow, not a room
    if st[i, 4] >= 60000: continue
    x, y, w, h = st[i, :4]; m = l[y:y + h, x:x + w] == i
    if st[i, 4] < 1500 or coarse[y:y + h, x:x + w][m].mean() >= 0.5:
        bld[y:y + h, x:x + w][m] = 1
        if abs(x - 437) < 6 and abs(y - 4171) < 6:             # the one shadow wedge the floor test misses (by entrance 14)
            t = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_OPEN, E(11))
            wedge[y:y + h, x:x + w] = cv2.dilate(t, E(5)) & m.astype(np.uint8); print('wedge px', int(t.sum()))
bld = cv2.morphologyEx(bld, cv2.MORPH_OPEN, E(41))             # cut thin leaks into bright aerial
n, l, st, _ = cv2.connectedComponentsWithStats(bld)
big = 1 + int(np.argmax(st[1:, 4])); bld = (l == big).astype(np.uint8)
bld = cv2.dilate(bld, E(int(sys.argv[4]) if len(sys.argv) > 4 else 9))   # take in the wall's outer line
np.save(W + 'bld.npy', bld)
# entrance ovals (and their entrance name boxes): flat grey marks on the outline
ovals = [(2745,449),(3608,914),(4014,1453),(4637,1236),(5110,1724),(5644,1505),(7033,1266),(5675,5457),(4270,4702),
         (4110,4782),(3977,5037),(3097,5580),(1288,5747),(215,3975)]          # 14 and 18 are all but wiped in the source: not kept
keep = np.zeros_like(bld)
for cx, cy in ovals:
    cv2.ellipse(keep, (cx, cy), (66, 53), 0, 0, 360, 1, -1)
cv2.rectangle(keep, (2333 - 100, 5788 - 52), (2333 + 100, 5788 + 52), 1, -1)             # 16/17 is a long oval
cv2.circle(keep, (2333 - 100, 5788), 52, 1, -1); cv2.circle(keep, (2333 + 100, 5788), 52, 1, -1)
for x0, y0, x1, y1 in [(3640, 876, 3917, 957), (4690, 1197, 4949, 1276), (5353, 1466, 5600, 1547)]:   # entrance name boxes
    r = np.zeros((y1 - y0, x1 - x0), np.uint8); cv2.rectangle(r, (6, 0), (x1 - x0 - 7, y1 - y0 - 1), 1, -1); cv2.rectangle(r, (0, 6), (x1 - x0 - 1, y1 - y0 - 7), 1, -1)
    for c in [(6, 6), (x1 - x0 - 7, 6), (6, y1 - y0 - 7), (x1 - x0 - 7, y1 - y0 - 7)]: cv2.circle(r, c, 6, 1, -1)
    keep[y0:y1, x0:x1] |= r
np.save(W + 'keep.npy', keep)
out = a.copy()
out[(bld == 0) & (keep == 0)] = 255
out[wedge > 0] = 255
edge = np.ones_like(bld); edge[200:Ht - 120, 95:Wd - 140] = 0      # picture border: grid letters, credits
out[(edge > 0) & (keep == 0)] = 255
# inside: ground to white, ink to black, specks off
ins = bld > 0
lut = np.clip((np.arange(256) - 70) * 255.0 / (222 - 70), 0, 255).astype(np.uint8)
out[ins & (keep == 0)] = lut[out[ins & (keep == 0)]]
dark = ((out < 140) & ins & (keep == 0)).astype(np.uint8)
n, l, st, _ = cv2.connectedComponentsWithStats(dark, connectivity=8)
small = np.where(st[:, 4] <= 24)[0]; small = small[small > 0]
sm = np.isin(l, small)
out[cv2.dilate(sm.astype(np.uint8), E(3)) > 0] = 255
print('specks', len(small))
np.save(W + 'bg5.npy', out)
im = Image.fromarray(out); im.save(W + 'bg5.png'); im.save(OUT, 'PDF', resolution=192.0, quality=88)
Image.fromarray(out[::4, ::4]).save(W + 'bg5-small.png')
