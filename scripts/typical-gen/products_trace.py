"""Trace a maker's raster drawing (or product photo) into stencil line work, for extract-products.py.

Some makers publish their dimension drawings as pictures inside the PDF (Verkada's
multisensor, fisheye and split cameras, HES's 1006 dimension sheet). This renders
the view's clip from the page, keeps the dark line work (gray dimension lines
and light shading fall below the ink threshold), and turns it into paths:

- outline: the outer contour of the filled silhouette, heavy line;
- detail: the center lines of the inner ink (skeleton), light line, short
  scraps dropped. Photos ("photo": true) give the silhouette only, plus
  edges where the photo's tone changes sharply ("edges").

Scale comes from "fit" (published width or height), as for lifted art.
"""
import numpy as np
import cv2
import pymupdf
from skimage.morphology import skeletonize

N8 = [(-1, -1), (-1, 0), (-1, 1), (0, -1), (0, 1), (1, -1), (1, 0), (1, 1)]


def render_rgb(page, clip, zoom):
    """The clip (shown page points) as an RGB array. A rotated page's clip is not in shown
    coordinates for get_pixmap, so the clip is taken back to the unrotated page first."""
    r = pymupdf.Rect(clip)
    if not page.rotation:
        pix = page.get_pixmap(matrix=pymupdf.Matrix(zoom, zoom), clip=r, alpha=False)
        return np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height, pix.width, pix.n)[:, :, :3].copy()
    pix = page.get_pixmap(matrix=pymupdf.Matrix(zoom, zoom), alpha=False)  # whole page, shown orientation
    a = np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height, pix.width, pix.n)[:, :, :3]
    x0, y0, x1, y1 = (int(round(v * zoom)) for v in r)
    return a[max(y0, 0):y1, max(x0, 0):x1].copy()


def render(page, clip, zoom):
    return cv2.cvtColor(render_rgb(page, clip, zoom), cv2.COLOR_RGB2GRAY)


def ink_box(page, clip, zoom=4.0, thresh=240):
    """Box (page points) of everything not white inside the clip: a photo's product."""
    g = render(page, clip, zoom)
    ys, xs = np.nonzero(g < thresh)
    return [clip[0] + xs.min() / zoom, clip[1] + ys.min() / zoom, clip[0] + (xs.max() + 1) / zoom, clip[1] + (ys.max() + 1) / zoom]


def _keep_big(mask, min_px):
    n, lab, st, _ = cv2.connectedComponentsWithStats(mask.astype(np.uint8), connectivity=8)
    keep = np.zeros(n, bool)
    for i in range(1, n):
        if max(st[i, cv2.CC_STAT_WIDTH], st[i, cv2.CC_STAT_HEIGHT]) >= min_px:
            keep[i] = True
    return keep[lab]


def silhouette(ink, close_px):
    """Everything not reachable from the border: the product's filled outline."""
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * close_px + 1, 2 * close_px + 1))
    closed = cv2.morphologyEx(ink.astype(np.uint8), cv2.MORPH_CLOSE, k)
    h, w = closed.shape
    pad = np.zeros((h + 2, w + 2), np.uint8)
    pad[1:-1, 1:-1] = closed
    ff = pad.copy()
    mask = np.zeros((h + 4, w + 4), np.uint8)
    cv2.floodFill(ff, mask, (0, 0), 2)
    return (ff[1:-1, 1:-1] != 2)


def trace_skeleton(sk):
    """Skeleton pixels to polylines (lists of (x, y) pixel points)."""
    ys, xs = np.nonzero(sk)
    pts = set(zip(ys.tolist(), xs.tolist()))

    def nb(p):
        return [(p[0] + dy, p[1] + dx) for dy, dx in N8 if (p[0] + dy, p[1] + dx) in pts]

    changed = True
    while changed:  # staircase corners: a pixel whose two neighbours touch each other is redundant
        changed = False
        for p in list(pts):
            n = nb(p)
            if len(n) == 2 and max(abs(n[0][0] - n[1][0]), abs(n[0][1] - n[1][1])) == 1:
                pts.discard(p)
                changed = True
    deg = {p: len(nb(p)) for p in pts}
    used = set()
    lines = []

    def walk(a, b):
        line = [a, b]
        used.add((a, b)), used.add((b, a))
        prev, cur = a, b
        while deg[cur] == 2:
            nxt = [q for q in nb(cur) if q != prev and (cur, q) not in used]
            if not nxt:
                break
            prev, cur = cur, nxt[0]
            used.add((prev, cur)), used.add((cur, prev))
            line.append(cur)
        return line

    for p in pts:
        if deg[p] != 2:
            for q in nb(p):
                if (p, q) not in used:
                    lines.append(walk(p, q))
    for p in pts:  # closed loops
        for q in nb(p):
            if (p, q) not in used:
                lines.append(walk(p, q))
    return [[(x, y) for y, x in ln] for ln in lines]


def smooth(pts, closed, n=7):
    """Moving average over a pixel polyline (ends kept), as float32 points for approxPolyDP."""
    if len(pts) > 2 * n:
        k = np.ones(n) / n
        if closed:
            ext = np.concatenate([pts[-n:], pts, pts[:n]])
            pts = np.stack([np.convolve(ext[:, i], k, "same")[n:-n] for i in (0, 1)], 1)
        else:
            sm = np.stack([np.convolve(pts[:, i], k, "same") for i in (0, 1)], 1)
            sm[: n // 2 + 1], sm[-(n // 2 + 1):] = pts[: n // 2 + 1], pts[-(n // 2 + 1):]
            pts = sm
    return pts.astype(np.float32).reshape(-1, 1, 2)


def _poly_len(pts):
    return sum(np.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]) for i in range(len(pts) - 1))


def trace_view(page, clip, entry, name, tol_in=0.012):
    """Returns (view, inches per page point, art box in page points)."""
    opt = {**entry.get("trace", {}), **entry.get("traceView", {}).get(name, {})}
    zoom = opt.get("zoom", 8.0)
    g0 = render(page, clip, zoom)
    for ex in entry.get("exclude", {}).get(name, []):  # page points
        x0, y0 = int((ex[0] - clip[0]) * zoom), int((ex[1] - clip[1]) * zoom)
        x1, y1 = int((ex[2] - clip[0]) * zoom), int((ex[3] - clip[1]) * zoom)
        g0[max(y0, 0):max(y1, 0), max(x0, 0):max(x1, 0)] = 255
    blur = opt.get("blur", 0.25)  # page points: softens the raster's pixel steps before thresholding
    g = cv2.GaussianBlur(g0, (0, 0), blur * zoom) if blur else g0
    photo = opt.get("photo", False)
    ink = g < opt.get("thresh", 245 if photo else 150)
    if photo:  # a white housing on a white page: its edges close the silhouette
        ink |= cv2.dilate(cv2.Canny(g, *opt.get("silEdges", (15, 45))), np.ones((3, 3), np.uint8)) > 0
    ink = _keep_big(ink, opt.get("minPx", 6 * zoom))
    fine = None
    if not photo:  # light gray inner lines: a lighter blur and their own threshold
        g1 = cv2.GaussianBlur(g0, (0, 0), 0.1 * zoom)
        fine = _keep_big(g1 < opt.get("detailThresh", opt.get("thresh", 150)), opt.get("minPx", 6 * zoom))
    sil = silhouette(ink | fine if fine is not None else ink, opt.get("close", 2 if not photo else 4))
    sil = _keep_big(sil, opt.get("minPx", 6 * zoom) * 3)
    if opt.get("symmetric"):  # round product, one edge lost in a white-on-white photo: mirror about the dark body's axis
        dys, dxs = np.nonzero(g < 100)
        cx = (dxs.min() + dxs.max()) / 2
        xs_all = np.arange(sil.shape[1])
        src_x = np.clip(np.round(2 * cx - xs_all).astype(int), 0, sil.shape[1] - 1)
        sil = sil | sil[:, src_x]
        k_el = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (int(2 * zoom) * 2 + 1,) * 2)
        sil = cv2.morphologyEx(sil.astype(np.uint8), cv2.MORPH_CLOSE, k_el) > 0
    ys, xs = np.nonzero(sil)
    if len(xs) == 0:
        raise SystemExit(f"{entry['id']} {name}: nothing traced")
    bx0, by0, bx1, by1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
    fit = entry["fit"][name]
    if fit[0] == "wh":  # drawing not to scale: fit both published sizes
        kx, ky = fit[1] / (bx1 - bx0), fit[2] / (by1 - by0)
    else:
        kx = ky = fit[1] / ((bx1 - bx0) if fit[0] == "w" else (by1 - by0))
    k = (kx * ky) ** 0.5
    flip_x = entry.get("flipX", {}).get(name, False)
    flip_y = entry.get("flipY", {}).get(name, False)

    def tx(x, y):
        X = (bx1 - x) if flip_x else (x - bx0)
        Y = (by1 - y) if flip_y else (y - by0)
        return (round(float(X * kx), 4), round(float(Y * ky), 4))

    tol = tol_in / k
    heavy = []
    cs, _ = cv2.findContours(sil.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    for c in cs:
        if cv2.contourArea(c) < (0.1 / k) ** 2:
            continue
        ap = cv2.approxPolyDP(smooth(c[:, 0, :].astype(float), True), tol, True)[:, 0, :]
        heavy.append(["M", *tx(*ap[0])])
        heavy += [["L", *tx(*p)] for p in ap[1:]]
        heavy.append(["Z"])
    light = []
    if opt.get("detail", not photo):
        edge = cv2.erode(sil.astype(np.uint8), np.ones((3, 3), np.uint8), iterations=int(opt.get("rimPt", 1.6) * zoom))
        if photo:
            src = cv2.Canny(g, *opt.get("edges", (60, 140))) > 0
        else:
            src = fine
        sk = skeletonize(src & edge.astype(bool))
        min_len = opt.get("minLine", 0.15) / k
        for ln in trace_skeleton(sk):
            if _poly_len(ln) < min_len:
                continue
            ap = cv2.approxPolyDP(smooth(np.array(ln, float), False), tol, False)[:, 0, :]
            light.append(["M", *tx(*ap[0])])
            light += [["L", *tx(*p)] for p in ap[1:]]
    size = [round(float((bx1 - bx0) * kx), 3), round(float((by1 - by0) * ky), 3)]
    prims = [{"t": "path", "segs": heavy, "w": 0.35}]
    if light:
        prims.append({"t": "path", "segs": light, "w": 0.18})
    box = [clip[0] + bx0 / zoom, clip[1] + by0 / zoom, clip[0] + bx1 / zoom, clip[1] + by1 / zoom]
    return {"size": size, "prims": prims}, k * zoom, box
