# South Amboy MS/HS backdrop, third build (bg3).
# Source: Survey export (one RGB picture). Take off only what Survey drew on top
# (tag boxes, grid lines, grid labels, dark icons, pink discs, corridor tint) by
# un-blending the see-through layers, so walls, room names and numbers under them stay.
# Layer order in the source, bottom to top: plan, corridor tint, grid lines + grid labels,
# tag boxes, pink discs, icons.
import numpy as np, json, cv2, sys
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
W = '/mnt/project-files/clickup-rebuilds/20-south-amboy/work/'
SRC = '/tmp/claude-0/-home-user-plot/08031956-55ca-59d3-987a-30d741c4eb76/scratchpad/sa-bg3/'
HERE = '/tmp/claude-0/-home-user-plot/08031956-55ca-59d3-987a-30d741c4eb76/scratchpad/sa-bg4/'
OUT = sys.argv[1] if len(sys.argv) > 1 else HERE + 'plans-ms-hs-bg4.pdf'
a = np.load(SRC + 'src.npy')
Ht, Wd = a.shape[:2]
dev = json.load(open(W + 'ms-devices.json'))
lab = json.load(open(W + 'ms-labels.json'))
E = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n))

# ---------- masks taken from the untouched source ----------
# tag boxes: 292 x 52 (one line) or 292 x 104 (two lines), 76 % grey: black under it reads 100, white 161
BOX_K, BOX_T = 0.24, 100.0
boxmask = np.zeros((Ht, Wd), np.uint8)
boxcnt = np.zeros((Ht, Wd), np.uint8)
def boxcolour(c):
    R, G = c[..., 0].astype(int), c[..., 1].astype(int)
    M = ((G >= 112) & (G <= 172) & (R >= 146) & (R <= 205)).astype(np.uint8)
    M = cv2.morphologyEx(M, cv2.MORPH_CLOSE, np.ones((13, 13), np.uint8))
    return cv2.morphologyEx(M, cv2.MORPH_OPEN, np.ones((30, 120), np.uint8))
nb = [0, 0, 0]
def addwin(x0, y0, x1, y1, nominal):
    x0, y0 = max(x0, 0), max(y0, 0)
    M = boxcolour(a[y0:y1, x0:x1])
    if nominal:
        nx0, ny0, nx1, ny1 = nominal
        sub = M[ny0 - y0:ny1 - y0, nx0 - x0:nx1 - x0]
        frac = sub.mean() if sub.size else 0
        if True:      # the tag text was read here, so the box is here (un-blending plain floor changes nothing)
            boxmask[ny0:ny1, nx0:nx1] = 1; nb[0] += 1; boxcnt[ny0:ny1, nx0:nx1] += 1
        else:
            nb[1] += 1
    if M.sum() >= 2000:
        boxmask[y0:y1, x0:x1] |= cv2.dilate(M, np.ones((5, 5), np.uint8)); nb[2] += 1
for k, v in lab.items():
    cx, cy = v['cx'], v['cy']
    one = v['type'] is None
    # one-line or two-line: look at the picture when it can tell, else go by the tag kind
    low = boxcolour(a[cy + 35:cy + 80, cx - 140:cx + 140]).mean()
    up = boxcolour(a[cy - 20:cy + 27, cx - 140:cx + 140]).mean()
    if up > 0.3:
        one = low < 0.3
    addwin(cx - 220, cy - 80, cx + 220, cy + 140, (cx - 148, cy - 25, cx + 148, cy + (30 if one else 82)))
for v in dev:
    x, y = int(v['x']), int(v['y'])
    addwin(x - 220, y + 60, x + 220, y + 260, None)
print('boxes nominal/skipped/colour', nb, 'px', int(boxmask.sum()))

# dark icons (their colour is dark in red): grey door-point disc, blue wired door, green node/server
iconmask = np.zeros((Ht, Wd), np.uint8)
for v in dev:
    x, y = int(v['x']), int(v['y'])
    k = v['kind']
    if k not in ('1DR', 'DPRP', 'NODE', 'SVR'):
        continue
    r = 115
    x0, y0 = max(x - r, 0), max(y - r, 0)
    c = a[y0:y + r, x0:x + r].astype(int)
    R, G, B = c[..., 0], c[..., 1], c[..., 2]
    if k == 'DPRP':
        M = ((abs(R - G) < 14) & (abs(R - B) < 14) & (R > 38) & (R < 95)) | ((R > 90) & (R < 152) & (G > 48) & (G < 82) & (B > 28) & (B < 80))
    elif k == '1DR':
        M = (R < 90) & (G > 80) & (G < 150) & (B > 170)
    else:
        M = (R < 100) & (G > 105) & (G < 175) & (B > 40) & (B < 120)
    M = M.astype(np.uint8)
    M = cv2.morphologyEx(M, cv2.MORPH_OPEN, E(9))
    n, l, st, cen = cv2.connectedComponentsWithStats(M)
    if n < 2:
        print('icon not found', k, x, y); continue
    best = 1 + int(np.argmax(st[1:, 4]))
    if st[best, 4] < 3000:
        print('icon small', k, x, y, st[best, 4]); continue
    hull = cv2.convexHull(cv2.findNonZero((l == best).astype(np.uint8)))
    m2 = np.zeros_like(M); cv2.fillConvexPoly(m2, hull, 1)
    m2 = cv2.dilate(m2, E(13 if k == 'DPRP' else 25))
    iconmask[y0:y + r, x0:x + r] |= m2
print('icon px', int(iconmask.sum()))

f = a.astype(np.float32)
src_R = a[..., 0].copy()
del a

# ---------- 1. tag boxes (red channel only; green and blue follow red inside a box) ----------
# Pink discs lie over the boxes and lift red toward 245. The plain body of a box reads 161
# with no pink, so the local body level tells how much pink is on top; take that off first.
bm = boxmask.astype(bool)
n_, l_, st_, cen_ = cv2.connectedComponentsWithStats(boxmask)
for i in range(1, n_):
    x, y, w, h, _ = st_[i]
    m = l_[y:y + h, x:x + w] == i
    r = f[y:y + h, x:x + w, 0]
    r8 = src_R[y:y + h, x:x + w].copy()
    r8[~m] = int(np.median(r8[m]))
    lev = cv2.morphologyEx(cv2.morphologyEx(r8, cv2.MORPH_OPEN, E(41)), cv2.MORPH_CLOSE, E(25))   # body level: no letters, no walls
    lev = cv2.blur(lev, (9, 9)).astype(np.float32)
    t = np.clip((245.0 - lev) / (245.0 - 161.0), 0.35, 1.0)
    t[lev < 150] = 1.0
    v = (r - (1 - t) * 245.0) / t
    v = np.clip((v - BOX_T) / BOX_K, 0, 255)
    for ch in range(3):
        f[y:y + h, x:x + w, ch][m] = v[m]
# white tag letters and the box rim: fill from around (only matters off the white floor)
n, l, st, cen = cv2.connectedComponentsWithStats(boxmask)
for i in range(1, n):
    x, y, w, h, _ = st[i]
    x0, y0, x1, y1 = max(x - 12, 0), max(y - 12, 0), x + w + 12, y + h + 12
    m = boxmask[y0:y1, x0:x1]
    sr = src_R[y0:y1, x0:x1]
    loc = cv2.medianBlur(sr, 61)
    txt = ((sr > 172) & (loc < 150) & (m > 0)).astype(np.uint8)
    txt = cv2.dilate(txt, E(5))
    rim = cv2.dilate(m, E(7)) - cv2.erode(m, E(9))
    # the rim only needs repair where the ground is not plain white
    crop = np.clip(f[y0:y1, x0:x1], 0, 255).astype(np.uint8)
    rim = rim & (cv2.erode(crop.min(-1), E(9)) < 235).astype(np.uint8)
    im = (txt | rim) & (1 - iconmask[y0:y1, x0:x1])
    if im.any():
        f[y0:y1, x0:x1] = cv2.inpaint(crop, im, 4, cv2.INPAINT_TELEA)

# ---------- 2. grid lines: 70 % of grey 224 ----------
GC = 224.0
vx = [1073, 2643, 4215, 5784, 7354, 8925, 10496, 12068, 13637]
hy = [1205, 2774, 4346, 5916, 7485, 9056, 10626, 12197]
HW = 26
REF = None
def profile(band):
    side = (band[:, 0].min(-1) >= 254) & (band[:, -1].min(-1) >= 254)
    if side.sum() < 100:
        return None
    med = np.median(band[side][..., 0], axis=0)
    al = np.clip((255.0 - med) / (255.0 - GC), 0, 0.705)
    al[al < 0.04] = 0
    return al if al.max() > 0.6 and al[HW] > 0.6 else None
src = np.load(SRC + 'src.npy', mmap_mode='r')
pv = [profile(src[:, x - HW:x + HW + 1]) for x in vx]
ph = [profile(np.transpose(src[y - HW:y + HW + 1], (1, 0, 2))) for y in hy]
good = [p for p in pv + ph if p is not None]
REF = np.median(np.array(good), axis=0)
print('line profiles found', len(good), 'of', len(pv) + len(ph))
def bridge(blk, al, axis):
    # the soft edges of a line never un-blend exactly: bridge them from both sides
    idx = np.where((al > 0) & (al < 0.66))[0]
    if not len(idx):
        return
    runs = np.split(idx, np.where(np.diff(idx) > 1)[0] + 1)
    for r in runs:
        lo, hi = max(r[0] - 2, 0), min(r[-1] + 2, len(al) - 1)
        for q in range(lo + 1, hi):
            t = (q - lo) / (hi - lo)
            if axis == 1:
                blk[:, q] = (1 - t) * blk[:, lo] + t * blk[:, hi]
            else:
                blk[q] = (1 - t) * blk[lo] + t * blk[hi]
inband = np.zeros(Wd, bool)
for x, p in zip(vx, pv):
    al = (REF if p is None else p)[None, :, None]
    blk = f[:, x - HW:x + HW + 1]
    blk[:] = (blk - al * GC) / (1 - al)
    np.clip(blk, 0, 255, out=blk)
    bridge(blk, al.ravel(), 1)
    inband[x - HW:x + HW + 1] = True
for y, p in zip(hy, ph):
    al = (REF if p is None else p)[:, None, None]
    seg = f[y - HW:y + HW + 1]
    seg[:] = (seg - al * GC) / (1 - al)          # crossings carry both lines, so they are un-blended twice
    np.clip(seg, 0, 255, out=seg)
    bridge(seg, al.ravel(), 0)
np.clip(f, 0, 255, out=f)
u8 = f.astype(np.uint8)
del f
for x in vx:      # calm the amplified JPEG noise inside the bands
    s = np.ascontiguousarray(u8[:, x - HW - 2:x + HW + 3])
    u8[:, x - HW:x + HW + 1] = cv2.medianBlur(s, 3)[:, 2:-2]
for y in hy:
    s = np.ascontiguousarray(u8[y - HW - 2:y + HW + 3])
    u8[y - HW:y + HW + 1] = cv2.medianBlur(s, 3)[2:-2]

# ---------- 3. grid labels: 66 % see-through, fill 229 with outline 20 ----------
LK = 0.308
ACF = 159.5
ACO = 22.5
P = 1570.6
nl = 0
def flatfloor(c):
    c = c.astype(int)
    R, G, B = c[..., 0], c[..., 1], c[..., 2]
    m = (G >= 250) & (R >= 250)
    for (r, g, b) in ((208, 254, 137), (253, 207, 192), (218, 206, 104), (251, 171, 145), (226, 170, 80), (250, 176, 173), (250, 217, 226), (222, 174, 98)):
        m |= (abs(R - r) < 10) & (abs(G - g) < 10) & (abs(B - b) < 12)
    return m
def flatfloor_u8(c, step=4096):
    o = np.zeros(c.shape[:2], np.uint8)
    for y in range(0, c.shape[0], step):
        o[y:y + step] = flatfloor(c[y:y + step]) * 255
    return o
# where the building is (flat floor colours), for the clean-up steps
sm = cv2.resize(flatfloor_u8(u8), (Wd // 16, Ht // 16), interpolation=cv2.INTER_AREA)
fl = (sm > 0.45 * 255).astype(np.uint8)
fl = cv2.morphologyEx(fl, cv2.MORPH_CLOSE, E(15))
fl = cv2.morphologyEx(fl, cv2.MORPH_OPEN, E(9))
n, l, st, cen = cv2.connectedComponentsWithStats(fl)
keep = np.zeros_like(fl)
for i in range(1, n):
    if st[i, 4] > 2000:
        keep[l == i] = 1
n, l, st, cen = cv2.connectedComponentsWithStats(1 - keep)      # small holes are overlapped discs, not courtyards
for i in range(1, n):
    if st[i, 4] < 8000:
        keep[l == i] = 1
floor = cv2.resize(keep, (Wd, Ht), interpolation=cv2.INTER_NEAREST).astype(bool)
Image.fromarray(keep * 255).save(HERE + 'floor.png')
ex = [135] + vx + [14845]
ey = [136] + hy + [12823]
labmask = np.zeros((Ht, Wd), np.uint8)
for i in range(10):
    for j in range(9):
        X, Y = (ex[i] + ex[i + 1]) / 2, (ey[j] + ey[j + 1]) / 2
        x0, x1, y0, y1 = int(X - 270), int(X + 270), int(Y - 135), int(Y + 135)
        if x0 < 0 or y0 < 0 or x1 > Wd or y1 > Ht:
            continue
        c = u8[y0:y1, x0:x1]
        G = c[..., 1]
        top = cv2.dilate(G, np.ones((61, 61), np.uint8)).astype(np.float32)
        ratio = G / np.maximum(top, 1)
        oc = ((ratio < 0.56) | (iconmask[y0:y1, x0:x1] > 0)).astype(np.uint8)
        # fills: bright parts closed in by the outline
        occ = cv2.morphologyEx(oc, cv2.MORPH_CLOSE, E(7))      # seal hairline gaps in the outlines
        n, l, st, cen = cv2.connectedComponentsWithStats(1 - occ, connectivity=4)
        border = set(l[0]) | set(l[-1]) | set(l[:, 0]) | set(l[:, -1])
        flat = flatfloor(c)
        F = np.zeros_like(oc)
        for q in range(1, n):
            if q in border or st[q, 4] < 500:
                continue
            if abs(cen[q][0] - 270) > 205 or abs(cen[q][1] - 135) > 92:      # fills sit in the middle of the cell
                continue
            comp = l == q
            if flat[comp].mean() > 0.5 or np.median(ratio[comp]) < 0.66:
                continue
            F[comp] = 1
        F = cv2.dilate(F, E(7)) & (1 - oc)
        if (i, j) in ((7, 2), (3, 7), (3, 4)):
            Image.fromarray(c).save(HERE + 'dbg-%d-%d.png' % (i, j)); Image.fromarray(F * 255).save(HERE + 'dbgF-%d-%d.png' % (i, j)); Image.fromarray(oc * 255).save(HERE + 'dbgO-%d-%d.png' % (i, j))
        if F.sum() < 1500:
            continue
        O = oc & cv2.dilate(F, E(29)) & (1 - iconmask[y0:y1, x0:x1])
        # an outline is a band, not a blob: keep only the part near a fill on thin structure
        Fm, Om = F.astype(bool), O.astype(bool)
        cf = c.astype(np.float32)
        cf[Fm] = (cf[Fm] - ACF) / LK
        cf[Om] = (cf[Om] - ACO) / LK
        if floor[y0:y1, x0:x1].mean() < 0.5:
            # on the aerial a pink disc over the label leaves the letters too light: bring each part
            # back to the tone of the ground around the label (only ever darker)
            ringm = (cv2.dilate(O | F, E(61)) > 0) & ~Fm & ~Om & ~floor[y0:y1, x0:x1]
            if ringm.sum() > 2000 and cf[ringm][:, 0].std() < 28:      # only on even ground
                ref = np.median(cf[ringm], axis=0)
                for mm in (Fm, Om):
                    mm2 = mm & ~floor[y0:y1, x0:x1]
                    if mm2.sum() > 200:
                        d = np.median(np.clip(cf[mm2], 0, 255), axis=0) - ref
                        d[d < 15] = 0
                        cf[mm2] -= d
        cu = np.clip(cf, 0, 255).astype(np.uint8)
        rim = (cv2.dilate(O, E(13)) & (1 - O) & (1 - F)) | (cv2.dilate(F, E(9)) & cv2.dilate(O, E(9)))
        # on plain white ground no repair is needed (and walls under the letters stay sharp)
        rim = rim & (cv2.erode(cu.min(-1), E(7)) < 235).astype(np.uint8)
        cu = cv2.inpaint(cu, rim, 3, cv2.INPAINT_TELEA)
        # off the building, a label that still stands out from the ground (a disc lay on it) is filled from around
        offm = (cv2.dilate(O | F, E(9)) > 0) & ~floor[y0:y1, x0:x1]
        ringm = (cv2.dilate(O | F, E(61)) > 0) & (cv2.dilate(O | F, E(15)) == 0) & ~floor[y0:y1, x0:x1]
        sc = np.asarray(src[y0:y1, x0:x1]).astype(np.int16)      # entrance markers (green ovals) are not filled over
        gm = ((sc[..., 1] - sc[..., 0] > 30) & (sc[..., 1] - sc[..., 2] > 60)).astype(np.uint8)
        gm = cv2.dilate(cv2.morphologyEx(cv2.morphologyEx(gm, cv2.MORPH_OPEN, E(7)), cv2.MORPH_CLOSE, E(41)), E(21))
        offm &= gm == 0
        if offm.sum() > 3000 and ringm.sum() > 2000:
            dd = float(np.median(cu[offm][:, 0])) - float(np.median(cu[ringm][:, 0]))
            print('label tone', i, j, round(dd))
            if dd > 30:
                cu = cv2.inpaint(cu, offm.astype(np.uint8), 5, cv2.INPAINT_TELEA)
                print('label filled from around', i, j)
        u8[y0:y1, x0:x1] = cu
        labmask[y0:y1, x0:x1] |= cv2.dilate(O | F, E(17))
        nl += 1
print('grid labels taken off', nl)

# ---------- 4. grey from red (pink discs, corridor tint, orange and red icons go white) ----------
R = u8[..., 0].astype(np.float32); G = u8[..., 1]; B = u8[..., 2]
out = ((R - 25) * 255 / (212 - 25)).clip(0, 255)
gs = ((G.astype(np.float32) - 10) * 255 / 190).clip(0, 255)
# ink under pink: walls (dark in green and blue) and blue room names read grey in red; print them dark
bright = cv2.dilate(out.astype(np.uint8), E(31)) > 235      # only thin ink on light ground
wall = (G < 50) & (u8[..., 0] < 200) & bright & cv2.dilate(floor.astype(np.uint8), E(41)).astype(bool)       # ink under any stack of discs keeps green near zero
text = (B.astype(np.int16) - u8[..., 0] > 60) & (G < 100) & (iconmask == 0)
ink = wall | text
out[ink] = np.minimum(out[ink], gs[ink])
out = out.astype(np.uint8)
del R, gs, ink, wall, text

# ---------- 5. dark icons: fill from around ----------
n, l, st, cen = cv2.connectedComponentsWithStats(iconmask)
for i in range(1, n):
    x, y, w, h, _ = st[i]
    x0, y0, x1, y1 = max(x - 40, 0), max(y - 40, 0), x + w + 40, y + h + 40
    m = iconmask[y0:y1, x0:x1]
    ring = cv2.dilate(m, E(41)) - m
    if np.median(out[y0:y1, x0:x1][ring > 0]) > 240:
        out[y0:y1, x0:x1][m > 0] = 255
    else:
        out[y0:y1, x0:x1] = cv2.inpaint(out[y0:y1, x0:x1], m, 6, cv2.INPAINT_TELEA)

# ---------- 6. inside the building: light leftovers (tint, ghosts of boxes and icons) go white ----------
# green entrance markers (ovals with a number) stay whole: keep the floor clean-up off them
src = np.load(SRC + 'src.npy', mmap_mode='r')
mk = np.zeros((Ht, Wd), np.uint8)
blue = np.zeros((Ht, Wd), np.uint8)
redic = np.zeros((Ht, Wd), np.uint8)
for y in range(0, Ht, 2048):
    c = np.asarray(src[y:y + 2048]).astype(np.int16)
    mk[y:y + 2048] = (abs(c[..., 0] - 138) < 22) & (abs(c[..., 1] - 195) < 18) & (abs(c[..., 2] - 66) < 28)
    blue[y:y + 2048] = c[..., 2] - c[..., 1] > 15          # room names are blue, also under a box or a disc
    redic[y:y + 2048] = (c[..., 0] > 200) & (c[..., 1] < 110)
mk = cv2.morphologyEx(mk, cv2.MORPH_OPEN, E(9))
mk = cv2.morphologyEx(mk, cv2.MORPH_CLOSE, E(41))
cnts, _ = cv2.findContours(mk, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
mk[:] = 0
cv2.drawContours(mk, [c for c in cnts if cv2.contourArea(c) > 6000], -1, 1, -1)
mk = cv2.dilate(mk, E(15))
print('entrance markers', len([c for c in cnts if cv2.contourArea(c) > 6000]))
floor &= mk == 0
lut = np.arange(256, dtype=np.float32)
lut[120:] = 120 + (lut[120:] - 120) * (255 - 120) / (185 - 120)
lut = lut.clip(0, 255).astype(np.uint8)
out[floor] = lut[out[floor]]
# what is still a flat grey patch inside the building is a leftover of a box or icon, not wall or lettering
blue = cv2.dilate(cv2.morphologyEx(blue, cv2.MORPH_OPEN, E(5)), E(7))
grey = ((out > 70) & (out < 236) & floor & (blue == 0)).astype(np.uint8)
blob = cv2.morphologyEx(grey, cv2.MORPH_OPEN, E(23))
blob = cv2.dilate(blob, E(35)) & grey
n, l, st, cen = cv2.connectedComponentsWithStats(blob)
print('grey leftovers', n - 1)
out[(blob > 0)] = 255
rim = cv2.dilate(redic, E(9)) & (cv2.erode(redic, E(3)) == 0).astype(np.uint8)
out[(rim > 0) & floor & (blue == 0) & (out > 40)] = 255
del rim
# a box lying on another box un-blends to a dark slab: wider than any wall or letter stroke, so take it off
dark = ((out < 90) & (cv2.dilate(boxmask, E(9)) > 0) & floor & (blue == 0)).astype(np.uint8)
slab = cv2.morphologyEx(cv2.morphologyEx(dark, cv2.MORPH_CLOSE, E(11)), cv2.MORPH_OPEN, E(21))
slab = cv2.dilate(slab, E(15)) & (cv2.dilate(dark, E(11)))
print('dark slabs', cv2.connectedComponents(slab)[0] - 1)
out[slab > 0] = 255
# flat strips that were plain box body in the source (not ink) but came out dark
strip = ((out < 110) & (cv2.dilate(boxmask, E(9)) > 0) & (src_R > 150)).astype(np.uint8)
strip = cv2.dilate(cv2.morphologyEx(strip, cv2.MORPH_OPEN, np.ones((3, 41), np.uint8)), E(9)) & (out < 200).astype(np.uint8) & (src_R > 150).astype(np.uint8)
out[strip > 0] = 255
# grid label leftovers inside the building (outline greys the un-blend missed): grey goes white, black ink stays
for i in range(10):
    for j in range(9):
        X, Y = (ex[i] + ex[i + 1]) // 2, (ey[j] + ey[j + 1]) // 2
        x0, x1, y0, y1 = max(X - 215, 0), X + 215, max(Y - 95, 0), Y + 95
        z = out[y0:y1, x0:x1]
        z[(z > 60) & (z < 236) & floor[y0:y1, x0:x1]] = 255
# one spot fixed by hand: the lower half of the ACSCTL/WHUB-1501 box left of "Kitchen" (a box on a grid line
# under two discs) comes out as a black bar; whiten what was plain box body there, wall ink (dark in the source) stays
z = out[10600:10680, 4280:4620]
z[(src_R[10600:10680, 4280:4620] > 150) & (z < 200)] = 255
exec(open(HERE + 'stage_green.py').read())
np.save(HERE + 'bg4-full.npy', out)
o = Image.fromarray(out).resize((Wd // 2, Ht // 2), Image.LANCZOS)
o.save(HERE + 'bg4.png')
o.save(OUT, 'PDF', resolution=192.0, quality=88)
print(o.size, OUT)
