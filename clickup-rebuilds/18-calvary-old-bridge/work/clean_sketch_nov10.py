# Calvary Old Bridge B02 (Nov 10): clean the phone photo of the marked-up addon plan (Image162 in the
# plan PDF, 559 x 1713). Takes off: highlighter colours, pencil shading, paper tone, the pen scribble in
# the middle and the handwriting (inside the boxes below, only straight wall lines are kept; a wall is
# joined across the scribble only where the same line runs on both sides of it). Keeps: every printed
# wall, door swing and room name, and the heavy marker outline of the addon. Nothing is drawn.
# usage: calv_sketch.py <sketch.png> <out.png> [debug.png]
import sys, numpy as np, cv2
src, out = sys.argv[1], sys.argv[2]
a = cv2.imread(src)
K = 3
g = a.max(axis=2)                                  # the lightest channel: highlighter turns to paper
g = cv2.resize(g, None, fx=K, fy=K, interpolation=cv2.INTER_CUBIC)
H, Wd = g.shape
bg = cv2.morphologyEx(g, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (181, 181)))
bg = cv2.GaussianBlur(cv2.medianBlur(bg, 151), (0, 0), 40).astype(np.float32)
f = np.clip(g.astype(np.float32) / np.maximum(bg, 1) * 255, 0, 255)      # even paper
LO, HI = float(sys.argv[4]) if len(sys.argv) > 4 else 60.0, float(sys.argv[5]) if len(sys.argv) > 5 else 118.0
fs = np.clip(f + 1.0 * (f - cv2.GaussianBlur(f, (0, 0), 4.0)), 0, 255)     # thin printed lines stand up
t = (np.clip((fs - LO) / (HI - LO), 0, 1) ** 1.5) * 255                              # pencil grey to white, ink to black
ink = (f < 135).astype(np.uint8)
def lines(m, L):
    keep = np.zeros_like(m)
    for horiz in (False, True):
        for deg in (-3, -2, -1, 0, 1, 2, 3):
            k = np.zeros((L, L), np.uint8); c = L // 2
            d = np.tan(np.radians(deg)) * c
            if horiz: cv2.line(k, (0, int(round(c - d))), (L - 1, int(round(c + d))), 1, 1)
            else: cv2.line(k, (int(round(c - d)), 0), (int(round(c + d)), L - 1), 1, 1)
            keep |= cv2.morphologyEx(m, cv2.MORPH_OPEN, k)
    return keep
# boxes with pen marks, in source pixels (x0, y0, x1, y1); 'S' = the heavy scribble
# 'H' = handwriting over walls, 'X' = handwriting on bare floor (all of it goes)
BOXES = [('S', 228, 545, 500, 815), ('X', 205, 1215, 440, 1300), ('X', 255, 1290, 345, 1350), ('H', 200, 1345, 440, 1425),
         ('X', 208, 1515, 350, 1665), ('H', 505, 1320, 559, 1540), ('H', 300, 425, 345, 480), ('H', 195, 785, 245, 835),
         ('H', 262, 95, 300, 150), ('H', 200, 1070, 300, 1125), ('X', 525, 890, 559, 960)]
res = t.copy()
for kind, x0, y0, x1, y1 in BOXES:
    x0, y0, x1, y1 = [v * K for v in (x0, y0, x1, y1)]
    m = ink[y0:y1, x0:x1]
    ln = lines(m, 45 * K)
    if kind == 'X': ln[:] = 0
    fat = cv2.morphologyEx(m, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9 * K, 9 * K)))
    ln &= 1 - cv2.dilate(fat, np.ones((5 * K, 5 * K), np.uint8))
    if kind == 'S':                                 # join a wall across the scribble: same line both sides
        v = cv2.morphologyEx(ln, cv2.MORPH_OPEN, np.ones((20 * K, 1), np.uint8))
        j = cv2.morphologyEx(v, cv2.MORPH_CLOSE, np.ones((230 * K, 1), np.uint8))
        j = cv2.morphologyEx(j, cv2.MORPH_OPEN, np.ones((1, 2), np.uint8))
        ln |= j
    n, lab, st, _ = cv2.connectedComponentsWithStats(ln)
    okc = np.maximum(st[:, 2], st[:, 3]) >= 50 * K; okc[0] = False
    ln = okc[lab].astype(np.uint8)
    ln = cv2.dilate(ln, np.ones((3, 3), np.uint8))
    sub = res[y0:y1, x0:x1]
    joined = np.minimum(sub, 30) if kind == 'S' else sub
    res[y0:y1, x0:x1] = np.where(ln == 1, np.where(ink[y0:y1, x0:x1] == 1, sub, joined), 255)
res = np.clip(res, 0, 255).astype(np.uint8)
n, lab, st, _ = cv2.connectedComponentsWithStats((res < 170).astype(np.uint8))   # pencil specks
sm = st[:, 4] < 45; sm[0] = False
res[sm[lab]] = 255
cv2.imwrite(out, cv2.cvtColor(res, cv2.COLOR_GRAY2BGR))
if len(sys.argv) > 3 and sys.argv[3] != '-':
    o = cv2.cvtColor(res, cv2.COLOR_GRAY2BGR)
    for kind, x0, y0, x1, y1 in BOXES: cv2.rectangle(o, (x0 * K, y0 * K), (x1 * K, y1 * K), (0, 0, 255), 2)
    both = np.hstack([cv2.resize(a, None, fx=K, fy=K), o])
    cv2.imwrite(sys.argv[3], cv2.resize(both, None, fx=0.37, fy=0.37, interpolation=cv2.INTER_AREA))
