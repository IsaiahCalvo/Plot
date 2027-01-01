# Find the Survey icons (filled circles) on the MS/HS layout raster and classify them.
import cv2, numpy as np, json, sys
a = cv2.imread(sys.argv[1]); H, W = a.shape[:2]
b, g, r = [a[:, :, i].astype(int) for i in range(3)]
sat = (r > 190) & (r - g > 80) & (r - b > 60)
white = (r > 225) & (g > 225) & (b > 225)
m = sat.astype(np.uint8)
# fill the white glyphs inside icons so each icon is a solid disc
m2 = cv2.morphologyEx(m, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (41, 41)))
dist = cv2.distanceTransform(m2, cv2.DIST_L2, 5)
peaks = (dist > 55) & (dist == cv2.dilate(dist, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (81, 81))))
ys, xs = np.nonzero(peaks)
pts = []
for x, y in sorted(zip(xs.tolist(), ys.tolist()), key=lambda p: -dist[p[1], p[0]]):
    if all((x - p[0]) ** 2 + (y - p[1]) ** 2 > 90 ** 2 for p in pts):
        pts.append((x, y))
out = []
for x, y in pts:
    R = 62
    win = a[max(0, y - R):y + R, max(0, x - R):x + R].astype(int)
    wb, wg, wr = win[:, :, 0], win[:, :, 1], win[:, :, 2]
    s = (wr > 190) & (wr - wg > 80)
    gmean = wg[s].mean() if s.any() else 0; bmean = wb[s].mean() if s.any() else 0
    crimson = gmean < 40 and bmean > 30  # AD400 / WHUB red-pink vs orange
    wh = (wr > 225) & (wg > 225) & (wb > 225)
    hh, ww = wh.shape
    stem = wh[hh // 2:, ww // 2 - 8:ww // 2 + 8].mean()  # antenna: white vertical stem below center
    out.append({'x': int(x), 'y': int(y), 'r': float(dist[y, x]), 'g': round(float(gmean)), 'b': round(float(bmean)),
                'crimson': bool(crimson), 'stem': round(float(stem), 2)})
json.dump(out, open(sys.argv[2], 'w'))
print(len(out))
