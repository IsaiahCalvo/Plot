# South Amboy MS/HS bg6 (Nov 10, look pass 12): bg5 with
#  (1) room names and numbers on West and East that an earlier round bit into put back from the source scan
#      (ms-hs-wireless-lock-layout.pdf, the Survey picture): where the source shows a letter's blue through a
#      see-through grid line, disc or tag box, that pixel prints as ink. Darken only; no letter drawn.
#  (2) entrance ovals rebuilt from the source's own green oval and white number where the source shows them,
#      and boxed out (white, wall ink left) where the source itself has a tag over the number;
#  (3) the white ghost of the Survey's red note under "324" boxed out (light fringe only, wall ink left).
# Same page and pixel size as bg5 (7492 x 6421). Usage: build_bg6.py bg5.png src.npy cands.txt out.png out.pdf
import numpy as np, cv2, sys
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
a = cv2.imread(sys.argv[1], 0); S = np.load(sys.argv[2], mmap_mode='r'); out = a.copy()
def src(x0, y0, x1, y1):
    sub = np.array(S[y0 * 2:y1 * 2, x0 * 2:x1 * 2])[..., ::-1]
    return cv2.resize(sub, (x1 - x0, y1 - y0), interpolation=cv2.INTER_AREA)
def fill(m):
    h, w = m.shape; f = np.zeros((h + 4, w + 4), np.uint8); t = cv2.copyMakeBorder(m, 1, 1, 1, 1, cv2.BORDER_CONSTANT, value=0)
    cv2.floodFill(t, f, (0, 0), 2); return (t[1:-1, 1:-1] != 2).astype(np.uint8)
# (1) names
ICONS = {0, 1}; SKIP = set(int(v) for v in sys.argv[6].split(',')) if len(sys.argv) > 6 and sys.argv[6] else set()
n1 = 0
for i, l in enumerate(open(sys.argv[3])):
    if i in ICONS or i in SKIP: continue
    x, y, w, h = [int(v) for v in l.split()]; x0, y0, x1, y1 = x - 8, y - 8, x + w + 8, y + h + 8
    s = src(x0, y0, x1, y1).astype(np.float32); B, G, R = s[..., 0], s[..., 1], s[..., 2]
    ratio = (B - G) / np.maximum(255 - G, 1)
    al = np.clip((ratio - 0.42) / 0.20, 0, 1) * (B - G > 24) * (B - R > 12)
    cur = out[y0:y1, x0:x1]
    miss = ((al > 0.6) & (cur > 128)).astype(np.uint8)                       # the source has the letter, the picture has paper
    miss = cv2.morphologyEx(miss, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))   # a one pixel rim is not a missing letter
    grow = cv2.dilate(miss, np.ones((9, 9), np.uint8)) > 0                    # whole letters the picture already has stay as they are
    new = np.where(grow, np.minimum(cur, (255 * (1 - al)).astype(np.uint8)), cur)
    n1 += int((new.astype(int) < out[y0:y1, x0:x1].astype(int) - 60).sum()); out[y0:y1, x0:x1] = new
# names under a Survey tag box (a flat grey see-through box): the letter's blue is weaker there, so a lower floor, inside the tag box only
for (x0, y0, x1, y1) in [(4850, 4545, 4915, 4610), (5290, 5270, 5410, 5312), (4020, 3880, 4058, 3945)]:
    s = src(x0, y0, x1, y1).astype(np.float32); B, G, R = s[..., 0], s[..., 1], s[..., 2]
    al = np.clip((B - G - 24) / 22, 0, 1) * (B - R > 10)
    out[y0:y1, x0:x1] = np.minimum(out[y0:y1, x0:x1], (255 * (1 - al)).astype(np.uint8))
print('name px put back', n1)
# (2) entrance ovals. centre, half size of the window
OV = {'13': (215, 3975, 90, 75), '16/17': (2333, 5788, 175, 75), '19': (3097, 5580, 90, 75), '20': (3977, 5037, 90, 75),
      '21': (4110, 4782, 90, 75), '22': (4270, 4702, 90, 75), '23': (5675, 5457, 90, 75)}
BOXOUT = {'15': (1288, 5747, 90, 75)}
for k, (cx, cy, hw, hh) in OV.items():
    x0, y0, x1, y1 = cx - hw, cy - hh, cx + hw, cy + hh
    s = src(x0, y0, x1, y1); hsv = cv2.cvtColor(s, cv2.COLOR_BGR2HSV); H, Sa, V = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    green = ((H >= 33) & (H <= 88) & (Sa > 45) & (V > 80)).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(cv2.morphologyEx(green, cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8)), connectivity=8)
    if n < 2: print(k, 'no oval found'); continue
    body = (lab == lab[hh, hw]) if lab[hh, hw] > 0 else (lab == 1 + int(np.argmax(st[1:, 4])))
    nom = np.zeros_like(green)                                                 # the oval's own outline, 6 px out: a corridor tint or a tag beside it is not the oval
    if k == '16/17':
        cv2.rectangle(nom, (hw - 100, hh - 58), (hw + 100, hh + 58), 1, -1); cv2.circle(nom, (hw - 100, hh), 58, 1, -1); cv2.circle(nom, (hw + 100, hh), 58, 1, -1)
    else: cv2.ellipse(nom, (hw, hh), (72, 59), 0, 0, 360, 1, -1)
    hull = (fill(body.astype(np.uint8)) > 0) & (nom > 0)
    num = hull & ~(green > 0) & (V > 150)
    # the number: white strokes that reach the oval's middle. A tag's small white letters lying over the oval's rim are not it.
    op = cv2.morphologyEx(num.astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    nn, nl, ns, _ = cv2.connectedComponentsWithStats(op, connectivity=8)
    core = np.zeros_like(green); cv2.ellipse(core, (hw, hh), (int(hw * 0.62), int(hh * 0.45)), 0, 0, 360, 1, -1)
    ids = [i for i in np.unique(nl[(core > 0) & (nl > 0)]) if ns[i, 4] >= 250]
    num = num & (cv2.dilate(np.isin(nl, ids).astype(np.uint8), np.ones((7, 7), np.uint8)) > 0)
    o = out[y0:y1, x0:x1]; o[hull] = 150; o[num] = 255
    print(k, 'oval px', int(hull.sum()), 'number px', int(num.sum()))
for k, (cx, cy, hw, hh) in BOXOUT.items():
    x0, y0, x1, y1 = cx - hw - 40, cy - hh - 40, cx + hw + 40, cy + hh + 40
    o = out[y0:y1, x0:x1]; el = np.zeros(o.shape, np.uint8); cv2.ellipse(el, (hw + 40, hh + 40), (hw - 12, hh - 12), 0, 0, 360, 1, -1)
    dark = (o < 110).astype(np.uint8); n, lab = cv2.connectedComponents(dark, connectivity=8)
    wall = np.isin(lab, np.unique(lab[(el == 0) & (lab > 0)])) & (lab > 0)      # ink that runs on outside the oval is wall
    o[(el > 0) & ~wall] = 255; print(k, 'boxed out')
# (3) ghost of the red note under 324: light fringe and loose specks only
for (x0, y0, x1, y1) in [(4105, 4352, 4400, 4520)]:
    o = out[y0:y1, x0:x1]; o[o > 100] = 255
    dark = (o < 140).astype(np.uint8); n, lab, st, _ = cv2.connectedComponentsWithStats(dark, connectivity=8)
    for i in range(1, n):
        if st[i, 4] <= 30: o[lab == i] = 255
cv2.imwrite(sys.argv[4], out)
Image.fromarray(out).save(sys.argv[5], 'PDF', resolution=192.0, quality=92)
