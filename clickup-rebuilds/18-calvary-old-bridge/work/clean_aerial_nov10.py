# Calvary Old Bridge B01 (Nov 10): clean the site aerial (Image108 in the plan PDF, 1741 x 2871, stored
# upside down). Takes off: the fire plan's see-through grid bands (un-blended, so the photo under them
# stays) and its grid letters, the "PROOF" / "CRG" watermark where it lies on the white floor plan (on the
# roofs and the lot it cannot be told from the photo and stays), and the "Parent Pick-Up/Drop-Off" street name, which the Sheet's
# crop cuts in half. Keeps: the photo, the floor plan with its room names, tenant names, the fire-plan
# signs. Nothing is drawn; removed marks are filled from the picture right beside them.
# usage: calv_aerial.py <aerial.png> <out.png> [debug prefix]
import sys, numpy as np, cv2
src, out = sys.argv[1], sys.argv[2]
dbg = sys.argv[3] if len(sys.argv) > 3 else None
a = cv2.imread(src).astype(np.float32)
H, Wd = a.shape[:2]
E = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n))

# ---- 1. grid bands: white at one strength per row; take the white back out
def unblend(img, c0, c1):
    A = img
    ref = (A[c0 - 6:c0 - 3].mean(0) + A[c1 + 4:c1 + 7].mean(0)) / 2.0          # the photo beside the band
    dif = np.abs(A[c0 - 6:c0 - 3].mean(0) - A[c1 + 4:c1 + 7].mean(0)).mean(1)
    refg = ref.mean(1)
    ok = dif < 12                                   # only where the picture is the same on both sides
    for r in range(c0 - 3, c1 + 4):
        row = A[r]; rg = row.mean(1)
        # band = (1 - al) * photo + al * tone : fit the line row = k * ref + b
        x, y = refg[ok], rg[ok]
        k, b = np.polyfit(x, y, 1)
        for _ in range(3):                          # drop outliers, fit again
            e = np.abs(y - (k * x + b)); keep = e < max(6.0, 1.5 * np.median(e))
            k, b = np.polyfit(x[keep], y[keep], 1)
        k = float(np.clip(k, 0.25, 1.0))
        if k > 0.97: continue
        A[r] = np.clip((row - b) / k, 0, 255)
for c0, c1 in [(284, 303), (933, 952), (1581, 1600), (2230, 2248)]:
    unblend(a, c0, c1)
at = np.ascontiguousarray(a.transpose(1, 0, 2))
for c0, c1 in [(490, 508), (1139, 1157)]:
    unblend(at, c0, c1)
a = np.ascontiguousarray(at.transpose(1, 0, 2))

g = a.mean(2); sat = a.max(2) - a.min(2)

# ---- 2. the white floor plan: watermark and band leftovers are neutral light grey on white -> white
white = ((a.min(2) > 150) & (sat < 22)).astype(np.uint8)
white = cv2.morphologyEx(white, cv2.MORPH_OPEN, E(9))
n, lab, st, _ = cv2.connectedComponentsWithStats(white)
big = st[:, 4] > 20000; big[0] = False
plan = cv2.morphologyEx(big[lab].astype(np.uint8), cv2.MORPH_CLOSE, E(25))
pad = cv2.copyMakeBorder(plan, 1, 1, 1, 1, cv2.BORDER_CONSTANT, value=0)
cv2.floodFill(pad, np.zeros((H + 4, Wd + 4), np.uint8), (0, 0), 2)
plan = (pad[1:-1, 1:-1] != 2).astype(np.uint8)                  # room names and the green path are inside it
inkn = cv2.dilate((g < 120).astype(np.uint8), np.ones((5, 5), np.uint8))
coln = cv2.dilate((sat > 40).astype(np.uint8), np.ones((5, 5), np.uint8))
wm_on_plan = (plan == 1) & (sat < 22) & (g > 150) & (inkn == 0) & (coln == 0)
a[wm_on_plan] = 255

# ---- 3. grid letters (I28 .. K32): at the same spot in every grid square
LX, LY = [245, 826, 1444], [152, 625, 1271, 1918, 2558]
boxes = [(x - 75, y - 38, x + 75, y + 38) for x in LX for y in LY]
# ---- 4. the cut street name, right edge
boxes_name = [(1480, 1640, 1741, 2871)]
mask = np.zeros((H, Wd), np.uint8)
g = a.mean(2); sat = a.max(2) - a.min(2)
def lines(m, L):
    keep = np.zeros_like(m)
    for horiz in (False, True):
        for deg in range(-12, 13, 2):
            k = np.zeros((L, L), np.uint8); c = L // 2
            d = np.tan(np.radians(deg)) * c
            if horiz: cv2.line(k, (0, int(round(c - d))), (L - 1, int(round(c + d))), 1, 1)
            else: cv2.line(k, (int(round(c - d)), 0), (int(round(c + d)), L - 1), 1, 1)
            keep |= cv2.morphologyEx(m, cv2.MORPH_OPEN, k)
    return keep
for x0, y0, x1, y1 in boxes:
    sub = g[y0:y1, x0:x1]; s = sat[y0:y1, x0:x1]
    pl = plan[y0:y1, x0:x1]
    frac = float(pl.mean())
    if frac >= 0.9:      # on the white plan: every grey mark goes, straight black wall lines stay; colour stays
        grey = ((s < 30) & (sub < 250) & (pl == 1)).astype(np.uint8)
        wall = cv2.dilate(lines(((sub < 70) & (s < 30)).astype(np.uint8), 41), np.ones((3, 3), np.uint8))
        mask[y0:y1, x0:x1] |= grey & (1 - wall)
    elif frac <= 0.1:    # on the photo: the label patch is filled from the picture round it
        mask[y0:y1, x0:x1] = 1
    # a label that lies across the plan's edge stays: taking it out would take the wall with it
for x0, y0, x1, y1 in boxes_name:
    sub = g[y0:y1, x0:x1]; s = sat[y0:y1, x0:x1]
    core = ((sub < 70) & (s < 45)).astype(np.uint8)
    rim = ((sub > 215) & (s < 30)).astype(np.uint8)
    # letters: dark core with a white rim round it
    core = core & cv2.dilate(rim, E(13))
    n, lab, st, _ = cv2.connectedComponentsWithStats(core)
    okc = st[:, 4] > 120; okc[0] = False
    core = okc[lab].astype(np.uint8)
    rim = rim & cv2.dilate(core, E(21))
    m = cv2.dilate(core | rim, E(19))
    mask[y0:y1, x0:x1] |= m
onp = (mask == 1) & (plan == 1)
a8 = np.clip(a, 0, 255).astype(np.uint8)
a8[onp] = 255
a8 = cv2.inpaint(a8, ((mask == 1) & (plan == 0)).astype(np.uint8) * 255, 9, cv2.INPAINT_TELEA)
a = a8.astype(np.float32)

# The watermark on the roofs and the parking lot stays: it is the same grey as roof seams and shadows,
# and a trial that lifted it out left the letters readable and the roof blotched.
wm = np.zeros((H, Wd), np.uint8)
res = np.clip(a, 0, 255).astype(np.uint8)
cv2.imwrite(out, res)
if dbg:
    cv2.imwrite(dbg + '-s.jpg', cv2.resize(res, None, fx=0.69, fy=0.69, interpolation=cv2.INTER_AREA))
    o = res.copy(); o[wm == 1] = (0, 0, 255); o[mask == 1] = (0, 255, 0)
    cv2.imwrite(dbg + '-m.jpg', cv2.resize(o, None, fx=0.5, fy=0.5, interpolation=cv2.INTER_AREA))
