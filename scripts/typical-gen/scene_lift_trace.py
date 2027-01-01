"""Trace a device raster into vector line work, for a product whose maker
publishes no vector drawing in the pose Schneider shows (the lift's `trace`
art). The picture is upsampled; its silhouette against the white page becomes
one outline, and its dark strokes are thinned to their center lines
(skeleton) and walked into polylines, then simplified. The result keeps
Schneider's outline, size and position exactly and is line work, not a picture.
"""
import numpy as np
import pymupdf


def has_smask(doc, xref):
    """A picture with a soft mask (550 Madison's Hanwha pictures): its shape is in the mask, not the color."""
    return smask_of(doc, xref) > 0


def smask_of(doc, xref):
    return (doc.extract_image(xref) or {}).get("smask", 0) if xref else 0


def raster(doc, xref):
    if has_smask(doc, xref):
        # Composite over white: ink where the mask is opaque.
        base = pymupdf.Pixmap(doc, xref)
        if base.n != 3:
            base = pymupdf.Pixmap(pymupdf.csRGB, base)
        mask = pymupdf.Pixmap(doc, smask_of(doc, xref))
        col = np.frombuffer(base.samples, dtype=np.uint8).reshape(base.height, base.width, base.n)[:, :, :3].mean(axis=2)
        al = np.frombuffer(mask.samples, dtype=np.uint8).reshape(mask.height, mask.width, mask.n)[:, :, 0].astype(float)
        if al.shape != col.shape:
            from scipy.ndimage import zoom
            al = zoom(al, (col.shape[0] / al.shape[0], col.shape[1] / al.shape[1]), order=1)
        return 255 - (al / 255) * (255 - col)
    pix = pymupdf.Pixmap(doc, xref)
    if pix.alpha:
        pix = pymupdf.Pixmap(pix, 0)
    if pix.n not in (1, 3):
        pix = pymupdf.Pixmap(pymupdf.csRGB, pix)
    a = np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height, pix.width, pix.n).astype(float)
    return a.mean(axis=2) if pix.n == 3 else a[:, :, 0]


def walk(skel):
    """Polylines (row, col) along a one-pixel skeleton: from each end, then round each loop."""
    pts = set(zip(*np.nonzero(skel)))
    nb = lambda p: [(p[0] + dy, p[1] + dx) for dy in (-1, 0, 1) for dx in (-1, 0, 1) if (dy or dx) and (p[0] + dy, p[1] + dx) in pts]
    seen, lines = set(), []
    order = sorted(pts, key=lambda p: len(nb(p)) != 1)  # ends first
    for start in order:
        if start in seen:
            continue
        line, cur = [start], start
        seen.add(start)
        while True:
            nxt = [q for q in nb(cur) if q not in seen]
            if not nxt:
                break
            nxt.sort(key=lambda q: abs(q[0] - cur[0]) + abs(q[1] - cur[1]))  # straight on first
            cur = nxt[0]
            seen.add(cur)
            line.append(cur)
        if len(line) > 1:
            lines.append(line)
    return lines


def trace(doc, xref, m, up=4, dark=150, tol=0.8, min_len=10, inner=True, filled=None, skeleton=False):
    """Polylines (lists of displayed points) for image xref placed by matrix m (image unit square to page).
    `filled`: a list that receives the outlines of solid dark areas (a black lens) to be filled, not stroked."""
    from scipy.ndimage import gaussian_filter, zoom
    from skimage.measure import approximate_polygon, find_contours
    from skimage.morphology import binary_dilation, binary_opening, disk, skeletonize
    g = raster(doc, xref)
    H, W = g.shape
    big = gaussian_filter(zoom(g, up, order=1), sigma=up * 0.5)
    pad = np.pad(big, 2, constant_values=255)
    to_page = lambda c: [pymupdf.Point((x - 2) / (W * up), (y - 2) / (H * up)) * m for y, x in c]
    out = []
    if skeleton:
        # A line picture drawn in thick strokes (550 Madison's Hanwha pictures): each stroke's center line,
        # stroked at his weight, so a stroke reads as one line and not as its two edges.
        sharp = np.pad(zoom(g, up, order=0), 2, constant_values=255)  # no blur: two strokes a pixel apart stay two
        for line in walk(skeletonize(sharp < dark)):
            if len(line) >= min_len * up / 4:
                out.append(to_page(approximate_polygon(np.array(line, dtype=float), tolerance=tol * up)))
        if filled is not None:
            # Areas wider than his strokes (a heavy band, its tabs) are filled too, so they keep their weight.
            wide = binary_opening(sharp < dark, disk(int(up * 1.5)))
            for c in find_contours(wide.astype(float), 0.5):
                if len(c) >= min_len * up / 2:
                    filled.append(to_page(approximate_polygon(c, tolerance=tol * up / 2)))
        return out
    rings = [c for c in find_contours(pad, 246) if len(c) >= min_len * up]
    if not inner:
        # The silhouette alone: drop light highlights inside the body (rings inside another ring's box).
        box = lambda c: (c[:, 0].min(), c[:, 1].min(), c[:, 0].max(), c[:, 1].max())
        within = lambda a, b: a is not b and box(a)[0] >= box(b)[0] and box(a)[1] >= box(b)[1] and box(a)[2] <= box(b)[2] and box(a)[3] <= box(b)[3]
        rings = [c for c in rings if not any(within(c, o) for o in rings)]
    for c in rings:
        out.append(to_page(approximate_polygon(c, tolerance=tol * up)))
    if not inner:
        return out
    # Thin dark strokes only (a shaded face is not a line): what an opening the width of a stroke removes.
    dk = pad < dark
    wide = binary_opening(dk, disk(int(up * 1.5)))
    for c in find_contours(wide.astype(float), 0.5):
        if len(c) >= min_len * up:
            (filled if filled is not None else out).append(to_page(approximate_polygon(c, tolerance=tol * up)))
    for line in walk(skeletonize(dk & ~binary_dilation(wide, disk(1)))):
        if len(line) >= min_len * up / 2:
            out.append(to_page(approximate_polygon(np.array(line, dtype=float), tolerance=tol * up)))
    return out


# Gray bands for `posterize`: (darker than, fill). Each band's region includes the darker ones,
# so the lighter fill sits under the darker and no seam shows between them.
BANDS = ((246, "#cccccc"), (165, "#8c8c8c"), (128, "#000000"))


def posterize(doc, xref, m, up=6, bands=BANDS, tol=0.35, min_area=1.0):
    """Schneider's picture as filled vector regions, one even-odd path per gray band.

    For his small device pictures (a few dozen pixels a side) that no maker
    drawing matches: the regions keep his outline, size, position and shading
    exactly, smoothed from his pixel steps. Returns [(polylines, fill)], lightest first.
    """
    from scipy.ndimage import gaussian_filter, zoom
    from skimage.measure import approximate_polygon, find_contours
    g = raster(doc, xref)
    H, W = g.shape
    # zoom() keeps the corner pixels' centers on the corners: big index b is source pixel b * (n - 1) / (n * up - 1).
    sx, sy = (W - 1) / (W * up - 1), (H - 1) / (H * up - 1)
    to_page = lambda c: [pymupdf.Point(((x - 2) * sx + 0.5) / W, ((y - 2) * sy + 0.5) / H) * m for y, x in c]
    out = []
    for level, fill in bands:
        # Each band's own pixels, smoothed and cut at half coverage: a band keeps his pixel widths, with no halo round a darker band.
        pad = np.pad(gaussian_filter(zoom((g < level).astype(float), up, order=1), sigma=up * 0.2), 2)
        polys = []
        for c in find_contours(pad, 0.5):
            if len(c) < 3:
                continue
            area = 0.5 * abs(np.dot(c[:, 0], np.roll(c[:, 1], 1)) - np.dot(c[:, 1], np.roll(c[:, 0], 1)))
            if area < min_area * up * up:
                continue
            polys.append(to_page(approximate_polygon(c, tolerance=tol * up)))
        if polys:
            out.append((polys, fill))
    return out
