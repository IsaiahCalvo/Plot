"""Pattern fills of the scene lift: Schneider's CAD export fills slabs, walls and
stone with a tiling pattern whose cell is a small raster (a 16 px slash, a few
stipple dots). MuPDF logs such a fill as one `fill-image` (its first cell) just
before the outline is stroked. Here each cell is turned into vector strokes
(a slash becomes a line, a dot a small disc) and repeated over the outline,
clipped to it, so the hatch is line work at Schneider's pitch and phase.
"""
import math

import numpy as np
import pymupdf


def tile_marks(doc, xref, data=None):
    """The cell's ink as marks in cell units (0..1): ("line", x1, y1, x2, y2, width) or ("dot", cx, cy, r)."""
    from skimage.measure import label, regionprops
    pix = pymupdf.Pixmap(data) if data else pymupdf.Pixmap(doc, xref)
    if pix.alpha:
        pix = pymupdf.Pixmap(pix, 0)
    a = np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height, pix.width, pix.n)
    gray = a[:, :, :3].mean(axis=2) if pix.n >= 3 else a[:, :, 0].astype(float)
    ink = gray < 230
    W, H = pix.width, pix.height
    marks = []
    # Grid cells (Galaxy's mullion and spandrel fills): a row or column inked edge to edge is a rule line across the cell.
    full_r, full_c = ink.all(axis=1), ink.all(axis=0)
    for full, horiz in ((full_r, True), (full_c, False)):
        k = 0
        while k < len(full):
            if not full[k]:
                k += 1
                continue
            e = k
            while e + 1 < len(full) and full[e + 1]:
                e += 1
            band = gray[k:e + 1, :] if horiz else gray[:, k:e + 1]
            g, mid, n = int(round(band.mean())), (k + e + 1) / 2, e - k + 1
            marks.append(("line", 0.0, mid / H, 1.0, mid / H, n / W, g) if horiz else ("line", mid / W, 0.0, mid / W, 1.0, n / W, g))
            k = e + 1
    if full_r.any() or full_c.any():
        ink = ink & ~full_r[:, None] & ~full_c[None, :]
    for rg in regionprops(label(ink, connectivity=2)):
        ys, xs = rg.coords[:, 0] + 0.5, rg.coords[:, 1] + 0.5
        vals = gray[rg.coords[:, 0], rg.coords[:, 1]]
        core = vals < 128
        # Anti-aliased cells: the dark core sets the stroke's weight and tone; a light-only mark (gray stipple) keeps its own.
        g = int(round(vals[core].mean() if core.any() else vals.mean()))
        weight = float((255 - vals).sum() / 255) if not core.any() else float(core.sum() + ((255 - vals[~core]) / 255).sum() * 0.5)
        if rg.area <= 4 or rg.axis_major_length < 2.5 * max(rg.axis_minor_length, 1):
            # A stipple dot: a square of the same area (Schneider's cells are 2 x 2 px).
            marks.append(("dot", xs.mean() / W, ys.mean() / H, math.sqrt(rg.area) / 2 / W, g))
            continue
        cx, cy = xs.mean(), ys.mean()
        th = rg.orientation  # angle between row axis and major axis
        ux, uy = math.sin(th), math.cos(th)
        proj = (xs - cx) * ux + (ys - cy) * uy
        lo, hi = proj.min() - 0.5, proj.max() + 0.5
        width = weight / (hi - lo)
        marks.append(("line", (cx + lo * ux) / W, (cy + lo * uy) / H, (cx + hi * ux) / W, (cy + hi * uy) / H, width / W, g))
    if any(m[0] == "line" for m in marks):
        # Anti-alias crumbs where a slash crosses the cell corner are not stipple.
        marks = [m for m in marks if m[0] == "line" or m[4] < 128]
    return marks


def flatten(segs):
    """Outline rings (lists of points) from a drawing's displayed subpaths."""
    rings, cur = [], []
    for op, pts in segs:
        if op == "poly":
            rings.append([(p.x, p.y) for p in pts])
            cur = []
            continue
        a = (pts[0].x, pts[0].y)
        if not cur or math.dist(cur[-1], a) > 0.05:
            if len(cur) > 2:
                rings.append(cur)
            cur = [a]
        if op == "l":
            cur.append((pts[1].x, pts[1].y))
        else:
            for k in range(1, 9):
                t = k / 8
                u = 1 - t
                cur.append(tuple(u**3 * pts[0][i] + 3 * u * u * t * pts[1][i] + 3 * u * t * t * pts[2][i] + t**3 * pts[3][i] for i in (0, 1)))
    if len(cur) > 2:
        rings.append(cur)
    return rings


def inside(pt, rings):
    x, y = pt
    c = False
    for ring in rings:
        n = len(ring)
        for i in range(n):
            (x1, y1), (x2, y2) = ring[i], ring[(i + 1) % n]
            if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
                c = not c
    return c


def clip_to(a, b, rings):
    """Parts of segment a-b inside the rings (even-odd)."""
    ts = [0.0, 1.0]
    dx, dy = b[0] - a[0], b[1] - a[1]
    for ring in rings:
        n = len(ring)
        for i in range(n):
            (x1, y1), (x2, y2) = ring[i], ring[(i + 1) % n]
            ex, ey = x2 - x1, y2 - y1
            den = dx * ey - dy * ex
            if abs(den) < 1e-12:
                continue
            t = ((x1 - a[0]) * ey - (y1 - a[1]) * ex) / den
            s = ((x1 - a[0]) * dy - (y1 - a[1]) * dx) / den
            if 0 < t < 1 and 0 <= s <= 1:
                ts.append(t)
    ts.sort()
    out = []
    for t0, t1 in zip(ts, ts[1:]):
        if t1 - t0 < 1e-6:
            continue
        m = (t0 + t1) / 2
        if inside((a[0] + m * dx, a[1] + m * dy), rings):
            out.append(((a[0] + t0 * dx, a[1] + t0 * dy), (a[0] + t1 * dx, a[1] + t1 * dy)))
    return out


def to_cell(marks, m, bbox):
    """Marks from the image's unit square to point offsets from the displayed cell's top-left (m: image matrix x rotation)."""
    out = []
    P = lambda u, v: pymupdf.Point(u, v) * m
    k = math.sqrt(abs(m.a * m.d - m.b * m.c))
    for mk in marks:
        if mk[0] == "dot":
            p = P(mk[1], mk[2])
            out.append(("dot", p.x - bbox[0], p.y - bbox[1], mk[3] * k, mk[4]))
        else:
            a, b = P(mk[1], mk[2]), P(mk[3], mk[4])
            out.append(("line", a.x - bbox[0], a.y - bbox[1], b.x - bbox[0], b.y - bbox[1], mk[5] * k, mk[6]))
    return out


def hatch(marks, cell, rings):
    """Marks (to_cell offsets) repeated over the rings. cell = (x0, y0, w, h) of one logged cell, displayed points.
    Returns (lines [(a, b, width_pt)], dots [(cx, cy, r_pt)])."""
    xs = [p[0] for r in rings for p in r]
    ys = [p[1] for r in rings for p in r]
    cx0, cy0, cw, ch = cell
    i0, i1 = math.floor((min(xs) - cx0) / cw) - 1, math.ceil((max(xs) - cx0) / cw) + 1
    j0, j1 = math.floor((min(ys) - cy0) / ch) - 1, math.ceil((max(ys) - cy0) / ch) + 1
    lines, dots = [], []
    for i in range(i0, i1):
        for j in range(j0, j1):
            ox, oy = cx0 + i * cw, cy0 + j * ch
            for m in marks:
                if m[0] == "dot":
                    p = (ox + m[1], oy + m[2])
                    if inside(p, rings):
                        dots.append((p[0], p[1], m[3], m[4]))
                else:
                    a = (ox + m[1], oy + m[2])
                    b = (ox + m[3], oy + m[4])
                    for s in clip_to(a, b, rings):
                        lines.append((s[0], s[1], m[5], m[6]))
    return lines, dots
