# Avon backdrop clean (Nov 10). Source: plans/plan-N-rgb.jpg, a grey scan of a fire pre-plan over an aerial.
# Takes off: the aerial outside the building, the fire-plan grid lines, grid letters, exit discs,
# shut-off icons and the copyright line. Keeps: every wall, door, room name and number, corridor and
# stair tone inside the building. Street and yard names on the aerial go with it (see the note near the end). Nothing is drawn: the building outline below is only where the picture is cut.
# usage: clean_bg_nov10.py <1|2|3> <src.jpg> <out.jpg> [debug prefix]
import os, sys, numpy as np, cv2
which, src, out = sys.argv[1], sys.argv[2], sys.argv[3]
dbg = sys.argv[4] if len(sys.argv) > 4 else None
g = cv2.imread(src, cv2.IMREAD_GRAYSCALE)
H, Wd = g.shape
E = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n))
# outline of the building at the outer face of its outer wall, clockwise, in source pixels.
# Read off 2x corner views of each source (first traced by fitting the long edges to the wall, then
# each corner checked and moved by hand). It only says where the picture is cut; it is not drawn.
OUTLINE = {
 '1': [[1620, 220], [2423, 286], [2293, 1541], [2435, 1548], [2418, 1849], [336, 1690], [343, 1474], [289, 1469], [311, 1116], [1535, 1201]],
 '2': [[1606, 213], [1903, 234], [1924, 162], [2120, 180], [2102, 255], [2402, 281], [2293, 1533], [2438, 1551], [2412, 1864], [340, 1683], [350, 1468], [281, 1463], [296, 1189], [302, 1099], [1530, 1214]],
 '3': [[1634, 191], [2442, 266], [2314, 1545], [2455, 1563], [2424, 1874], [303, 1697], [305, 1483], [249, 1476], [281, 1109], [1535, 1210]],
}[which]
poly = np.array(OUTLINE, np.int32)
body = np.zeros((H, Wd), np.uint8); cv2.fillPoly(body, [poly], 1)
body = cv2.dilate(body, E(5))

# ---- grid lines: thin, long, bright on the aerial. Trace each across the page.
th = cv2.morphologyEx(g, cv2.MORPH_TOPHAT, np.ones((11, 11), np.uint8))
thin = (th > 45).astype(np.uint8)
def trace(t, gg):
    h, w = t.shape
    long_ = cv2.morphologyEx(t, cv2.MORPH_OPEN, np.ones((1, 70), np.uint8))
    step = 100; pts = []
    for x0 in range(0, w - step + 1, step):
        prof = long_[:, x0:x0 + step].sum(1).astype(float); y = 0
        while y < h:
            if prof[y] >= 0.55 * step:
                y1 = y
                while y1 < h and prof[y1] >= 0.3 * step: y1 += 1
                pts.append((x0 + step / 2.0, (y + y1 - 1) / 2.0)); y = y1
            else: y += 1
    groups = []
    for x, y in sorted(pts, key=lambda p: p[1]):
        for G in groups:
            if abs(np.mean([q[1] for q in G[-6:]]) - y) < 22 and all(q[0] != x for q in G): G.append((x, y)); break
        else: groups.append([(x, y)])
    X = np.arange(w)
    strong = sorted([G for G in groups if len(G) >= 8], key=lambda G: np.mean([q[1] for q in G]))
    weak = [G for G in groups if 2 <= len(G) < 8]
    fits = []
    for G in strong:
        xs = np.array([q[0] for q in G]); yy = np.array([q[1] for q in G])
        Y = np.polyval(np.polyfit(xs, yy, 2), X)
        if fits and np.abs(Y - fits[-1]).mean() < 15: continue
        fits.append(Y)
    gaps = [np.mean(fits[i + 1] - fits[i]) for i in range(len(fits) - 1)]
    pitch = np.median(gaps)
    allf = [fits[0]]
    for i in range(len(fits) - 1):
        m = int(round(gaps[i] / pitch))
        for j in range(1, m):
            Y = fits[i] + (fits[i + 1] - fits[i]) * j / m     # a grid line between two traced ones
            best = None
            for G in weak:                                     # its own short pieces set its place
                r = np.mean([q[1] - Y[int(q[0])] for q in G])
                if abs(r) < 12 and (best is None or len(G) > best[0]): best = (len(G), r)
            if best: Y = Y + best[1]
            allf.append(Y)
        allf.append(fits[i + 1])
    # set each line on the picture's own faint line, piece by piece (it bends a little on the scan)
    f = gg.astype(np.float32)
    d = np.abs(f - cv2.blur(f, (1, 15)))
    R = np.where(d < 70, d, 0)
    out_ = []
    for Y in allf:
        cx, dd = [], []
        for x0 in range(0, w - 199, 200):
            xs = np.arange(x0, x0 + 200); yc = np.round(Y[xs]).astype(int)
            S = np.array([R[np.clip(yc + k, 0, h - 1), xs].mean() for k in range(-14, 15)])
            S = np.convolve(S, [0.25, 0.5, 0.25], 'same')
            k = int(np.argmax(S))
            if S[k] > 1.5 * np.median(S) + 2: cx.append(x0 + 100); dd.append(k - 14)
        if len(cx) >= 3:
            dd = np.array(dd, float)
            med = np.array([np.median(dd[max(i - 1, 0):i + 2]) for i in range(len(dd))])
            Y = Y + np.interp(X, cx, med)
        out_.append(Y)
    return X, out_
linemask = np.zeros((H, Wd), np.uint8); nl = []
HW = 4                                         # half width taken out along each grid line
bridged = g.astype(np.float32).copy()
for horiz in (True, False):
    X, fits = trace(thin if horiz else np.ascontiguousarray(thin.T), g if horiz else np.ascontiguousarray(g.T))
    nl.append(len(fits))
    A = bridged if horiz else np.ascontiguousarray(bridged.T)
    h = A.shape[0]
    for Y in fits:
        pts = np.stack([X, Y] if horiz else [Y, X], 1).round().astype(np.int32)
        cv2.polylines(linemask, [pts], False, 1, 2 * HW + 1)
        c = np.clip(np.round(Y).astype(int), HW + 2, h - HW - 3)
        lo_ = np.minimum(A[c - HW - 1, X], A[c - HW - 2, X]) * 0.5 + A[c - HW - 1, X] * 0.5
        hi_ = np.minimum(A[c + HW + 1, X], A[c + HW + 2, X]) * 0.5 + A[c + HW + 1, X] * 0.5
        for k in range(-HW, HW + 1):               # straight across the line, from its two sides
            t = (k + HW + 1) / (2.0 * HW + 2)
            A[c + k, X] = lo_ * (1 - t) + hi_ * t
    if not horiz: bridged = np.ascontiguousarray(A.T)
print('grid lines h/v', nl)
bridged = np.clip(bridged, 0, 255).astype(np.uint8)
bridged = np.where(g < 140, np.minimum(g, bridged), bridged)   # ink beside the grid line stays (a wall along it)

# ---- inside the building: grid lines out (filled from both sides), paper to white, lines to black
clean = bridged
f = clean.astype(np.float32)
f = np.clip(f + 0.7 * (f - cv2.GaussianBlur(f, (0, 0), 2.0)), 0, 255)
ins = clean[body == 1]
hi = float(np.percentile(ins, 70)) - 22; lo = float(np.percentile(ins, 2)) + 8
print('levels', lo, hi)
f = np.clip((f - lo) / (hi - lo), 0, 1) * 255
res = np.full((H, Wd), 255, np.float32)
res[body == 1] = f[body == 1]

# ---- names outside the building (street, yard): fat white letters on the aerial -> dark on white.
# Only well away from the building, so exit discs and shut-off signs beside the walls go.
outside = (body == 0).astype(np.uint8)
far = (cv2.distanceTransform(outside, cv2.DIST_L2, 5) > 90).astype(np.uint8)
g2 = bridged
loc = cv2.morphologyEx(g2, cv2.MORPH_TOPHAT, E(45))
let = ((g2 > 190) & (loc > 55) & (far == 1)).astype(np.uint8)
n, lab, st, _ = cv2.connectedComponentsWithStats(let)
w_, h_, ar = st[:, 2], st[:, 3], st[:, 4]
mx = np.maximum(w_, h_); mn = np.minimum(w_, h_); fillr = ar / (w_ * h_).astype(float)
ok = (ar >= 150) & (ar <= 4500) & (mx >= 30) & (mx <= 100) & (fillr > 0.2)
ok &= ~((fillr > 0.7) & (mx < 1.8 * mn) & (ar > 300))          # a solid blob is not a letter
ok[0] = False
big = ok[lab].astype(np.uint8)
rowj = cv2.dilate(big, np.ones((7, 45), np.uint8)) | cv2.dilate(big, np.ones((45, 7), np.uint8))
n2, lab2 = cv2.connectedComponents(rowj)
pairs = np.unique(np.stack([lab2[big == 1], lab[big == 1]], 1), axis=0)
cnt = np.bincount(pairs[:, 0], minlength=n2)
word = cv2.dilate((cnt >= 5)[lab2].astype(np.uint8), E(5))
ink = np.clip((g2.astype(np.float32) - 150) / 80.0, 0, 1) * (loc > 40)   # the letter's own grey edge
# Left off (NAMES=1 turns it on): on these scans the grid lines cross the names and the Sheet's crop cuts
# "Lincoln Ln." and "5th Ave." at its edge, so they came out broken. The address is in the title block.
if os.environ.get('NAMES') == '1': res = np.where(outside == 1, 255 - ink * word * 160, res)
res = np.clip(res, 0, 255).astype(np.uint8)
cv2.imwrite(out, cv2.cvtColor(res, cv2.COLOR_GRAY2BGR), [cv2.IMWRITE_JPEG_QUALITY, 93])
if dbg:
    o = cv2.cvtColor(g, cv2.COLOR_GRAY2BGR)
    o[linemask == 1] = (0, 200, 0)
    cv2.polylines(o, [poly], True, (0, 0, 255), 2)
    cv2.imwrite(dbg + '-over.jpg', o)
    cv2.imwrite(dbg + '-over-s.jpg', cv2.resize(o, None, fx=0.6, fy=0.6, interpolation=cv2.INTER_AREA))
    cv2.imwrite(dbg + '-out-s.jpg', cv2.resize(res, None, fx=0.6, fy=0.6, interpolation=cv2.INTER_AREA))
