"""Drop lettering from vendor line work (extract-vendor.py): logos, model names, label text,
approval marks. Lettering is a row of small closed shapes of uneven widths, few of them twins; a row of ports or
LEDs is the same shape repeated, so it stays."""
import math
import statistics

from products_vector import _pts, subpaths

GLYPH_H = 0.5  # inches: taller shapes are not lettering
GLYPH_W = 0.8


def _box(sp):
    """[x0, y0, x1, y1, length] of a subpath."""
    pts = _pts(sp)
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    length = sum(math.dist(a, b) for a, b in zip(pts, pts[1:]))
    return [min(xs), min(ys), max(xs), max(ys), length]


def _inside(a, b, tol=0.01):
    return a[0] >= b[0] - tol and a[1] >= b[1] - tol and a[2] <= b[2] + tol and a[3] <= b[3] + tol


def _twins(row):
    """1 - (distinct shapes / shapes) in a row: ports and LEDs repeat one shape, letters rarely do."""
    def same(a, b):
        wa, ha, wb, hb = a[2] - a[0], a[3] - a[1], b[2] - b[0], b[3] - b[1]
        return (abs(wa - wb) <= 0.015 * wa + 0.003 and abs(ha - hb) <= 0.015 * ha + 0.003
                and abs(a[4] - b[4]) <= 0.02 * a[4] + 0.005)
    classes = []
    for a in row:
        if not any(same(a, c) for c in classes):
            classes.append(a)
    return 1 - len(classes) / len(row)


def text_boxes(view, min_glyphs=3, aspect=2.2, spread=0.15, glyph_h=GLYPH_H):
    """Boxes (view inches) around rows of lettering, across or up the view."""
    boxes = [_box(sp) for p in view["prims"] for sp in subpaths(p["segs"]) if len(sp) > 1]
    flip = [[b[1], b[0], b[3], b[2], b[4]] for b in boxes]
    up = [[b[1], b[0], b[3], b[2]] for b in _rows(flip, min_glyphs, aspect, spread, glyph_h)]
    return _rows(boxes, min_glyphs, aspect, spread, glyph_h) + up


def _rows(boxes, min_glyphs, aspect, spread, glyph_h):
    small = [b for b in boxes if b[3] - b[1] <= glyph_h and b[2] - b[0] <= GLYPH_W]
    # a glyph's holes (the eye of an "a") belong to it
    area = lambda b: (b[2] - b[0]) * (b[3] - b[1])  # noqa: E731
    glyphs = [b for b in small if not any(_inside(b, o) and area(o) > 1.2 * area(b) for o in small)]
    glyphs.sort(key=lambda b: b[0])
    used, rows = set(), []
    for i, g in enumerate(glyphs):
        if i in used:
            continue
        row, used_i = [g], {i}
        grew = True
        while grew:
            grew = False
            x0, y0, x1, y1 = min(b[0] for b in row), min(b[1] for b in row), max(b[2] for b in row), max(b[3] for b in row)
            h = y1 - y0
            for j, b in enumerate(glyphs):
                if j in used_i or j in used:
                    continue
                bh = b[3] - b[1]
                overlap = min(y1, b[3]) - max(y0, b[1])
                gap = max(b[0] - x1, x0 - b[2], 0)
                if overlap >= 0.5 * min(h, bh) and gap <= 0.7 * max(h, bh) and 0.35 <= bh / max(h, 1e-6) <= 2.8:
                    row.append(b)
                    used_i.add(j)
                    grew = True
        used |= used_i
        if len(row) < min_glyphs:
            continue
        x0, y0, x1, y1 = min(b[0] for b in row), min(b[1] for b in row), max(b[2] for b in row), max(b[3] for b in row)
        widths = [b[2] - b[0] for b in row]
        cv = statistics.pstdev(widths) / (statistics.mean(widths) or 1)
        if (x1 - x0) >= aspect * (y1 - y0) and cv >= spread and _twins(row) < 0.5:
            h = y1 - y0
            for b in glyphs:  # a logo mark set a little apart (the "F" of FORTINET, HPE's box)
                if b[1] >= y0 - 0.15 * h and b[3] <= y1 + 0.15 * h and max(b[0] - x1, x0 - b[2]) <= 2 * h:
                    x0, x1 = min(x0, b[0]), max(x1, b[2])
            rows.append([x0 - 0.01, y0 - 0.01, x1 + 0.01, y1 + 0.01])
    return rows
