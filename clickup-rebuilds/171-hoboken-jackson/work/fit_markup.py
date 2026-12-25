# Fit EDC's System Surveyor markup picture (a scan of the architect's sheet) onto the architect's vector page,
# so EDC's camera icons land on the vector plan. Rough fit from the sheet border, then phase correlation in
# windows over the plan refines it to an affine (least squares).
# usage: python3 -I fit_markup.py markup.png plan.pdf page  -> prints the affine as JSON on the last line
#   {"a":..,"b":..,"c":..,"d":..,"e":..,"f":..,"res":..}: page_x = a*px + b*py + c, page_y = d*px + e*py + f
import sys, json, pymupdf
import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
scan = np.asarray(Image.open(sys.argv[1]).convert('L')).astype(float)
doc = pymupdf.open(sys.argv[2]); page = doc[int(sys.argv[3]) - 1]
H, W = scan.shape

k = 2.0  # render the vector page at 2 px a point
_pm = page.get_pixmap(matrix=pymupdf.Matrix(k, k), colorspace=pymupdf.csGRAY)
vec = np.asarray(Image.frombytes('L', (_pm.width, _pm.height), _pm.samples)).astype(float)

def shrink(img, f):
    h, w = img.shape[0] // f * f, img.shape[1] // f * f
    return img[:h, :w].reshape(h // f, f, w // f, f).mean(axis=(1, 3))

def shift(a, b):
    """Shift of b against a by phase correlation (dy, dx, peak)."""
    A = np.fft.fft2(a - a.mean()); B = np.fft.fft2(b - b.mean())
    R = A * np.conj(B); R /= np.abs(R) + 1e-9
    r = np.fft.ifft2(R).real
    dy, dx = np.unravel_index(r.argmax(), r.shape)
    if dy > a.shape[0] // 2: dy -= a.shape[0]
    if dx > a.shape[1] // 2: dx -= a.shape[1]
    return dy, dx, r.max()

# Rough fit: try scan-pixel-per-point scales, phase correlate at 1/8 size, keep the sharpest peak.
f = 8; vs = shrink(vec, f); best = None
for spp in np.arange(1.40, 1.80, 0.005):
    sk = k / spp  # vector px per scan px
    im = Image.fromarray(scan.astype(np.uint8)).resize((int(W * sk / f), int(H * sk / f)), Image.BILINEAR)
    b = np.full(vs.shape, 255.0); a2 = np.asarray(im).astype(float)
    hh, ww = min(vs.shape[0], a2.shape[0]), min(vs.shape[1], a2.shape[1]); b[:hh, :ww] = a2[:hh, :ww]
    dy, dx, q = shift(vs, b)
    if best is None or q > best[0]: best = (q, spp, dy * f, dx * f)
q, spp, oy, ox = best
sxk = syk = k / spp; sx0 = sy0 = 0; vx0, vy0 = ox, oy
print('rough: scan px per pt', round(spp, 3), 'offset vec px', ox, oy, 'peak', round(q, 3))
vx1, vy1 = vec.shape[1], vec.shape[0]

def resample(xs, ys):
    """Scan pixels at vector pixel grid (xs, ys) through the rough map (nearest)."""
    px = ((xs - vx0) / sxk + sx0).round().astype(int).clip(0, W - 1)
    py = ((ys - vy0) / syk + sy0).round().astype(int).clip(0, H - 1)
    return scan[py, px]

pairs = []
win = 512
for cy in range(400, int(vy1) - 400, 420):
    for cx in range(400, int(vx1 * 0.78), 420):
        ys, xs = np.mgrid[cy - win // 2: cy + win // 2, cx - win // 2: cx + win // 2]
        a = vec[cy - win // 2: cy + win // 2, cx - win // 2: cx + win // 2]
        b = resample(xs.astype(float), ys.astype(float))
        if a.std() < 20 or b.std() < 20: continue
        dy, dx, q = shift(a, b)
        if q < 0.02 or abs(dx) > 80 or abs(dy) > 80: continue
        # the scan content at vector (cx,cy) belongs at vector (cx+dx, cy+dy)
        spx = (cx - vx0) / sxk + sx0; spy = (cy - vy0) / syk + sy0
        pairs.append((spx, spy, (cx + dx) / k, (cy + dy) / k, q))
P = np.array(pairs)
print('windows', len(P))
M = np.c_[P[:, 0], P[:, 1], np.ones(len(P))]
for it in range(3):
    ax, *_ = np.linalg.lstsq(M, P[:, 2], rcond=None); ay, *_ = np.linalg.lstsq(M, P[:, 3], rcond=None)
    res = np.hypot(M @ ax - P[:, 2], M @ ay - P[:, 3])
    keep = res < max(2.0, np.median(res) * 3)
    M, P = M[keep], P[keep]
print('kept', len(P), 'median residual pt', round(float(np.median(res[keep])), 2), 'max', round(float(res[keep].max()), 2))
print(json.dumps({'a': ax[0], 'b': ax[1], 'c': ax[2], 'd': ay[0], 'e': ay[1], 'f': ay[2], 'res': float(np.median(res[keep]))}))
