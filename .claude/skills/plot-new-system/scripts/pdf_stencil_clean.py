"""Clean-up and conversion for pdf_stencil.py: drop dimension lines, specks and lettering,
map stroke weights, and write pieces as Plot path prims in inches (y down)."""

from pdf_stencil_geom import EPS, piece_box

THIN, NORMAL, HEAVY = 0.25, 0.5, 0.7
GLYPH_H = 0.25  # inches at full size: bigger shapes are not lettering (keypad buttons stay)


def drop_dims(pieces, clip, maxw):
    """Thin straight lines that run out of the clip (extension and dimension lines), and small
    filled triangles (arrowheads). The product's own heavy outline is never touched."""
    r = (clip.x0, clip.y0, clip.x1, clip.y1)

    def on_edge(p):
        return min(abs(p[0] - r[0]), abs(p[0] - r[2]), abs(p[1] - r[1]), abs(p[1] - r[3])) <= EPS * 2

    def line(pc):
        """One straight line, however many pieces it is stored in."""
        if any(s[0] != "l" for s in pc["segs"]):
            return False
        a, b = pc["segs"][0][1], pc["segs"][-1][-1]
        L = max(((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2) ** 0.5, 1e-9)
        return all(abs((b[0] - a[0]) * (a[1] - s[2][1]) - (a[0] - s[2][0]) * (b[1] - a[1])) / L <= 0.3 for s in pc["segs"])

    out = []
    for pc in pieces:
        straight = line(pc)
        thin = pc["w"] is not None and pc["w"] < 0.75 * maxw
        ends = [pc["segs"][0][1], pc["segs"][-1][-1]]
        if straight and thin and not pc["closed"] and any(on_edge(p) for p in ends):
            continue
        b = piece_box(pc)
        if pc["w"] is None and all(s[0] == "l" for s in pc["segs"]) and len(pc["segs"]) <= 4 and max(b[2] - b[0], b[3] - b[1]) < 8:
            continue
        out.append(pc)
    return out


def weight(w, maxw, distinct):
    """Stroke weight on paper: relative to the heaviest stroke in the view."""
    if w is None:
        return THIN  # a filled shape's edge
    if distinct <= 1:
        return NORMAL
    f = w / maxw if maxw else 1
    return HEAVY if f >= 0.75 else THIN if f <= 0.4 else NORMAL


def _r(v):
    return round(v, 4)


def to_prims(pieces, tx, maxw):
    """Pieces -> [{t:"path", segs, w}], one prim per weight, inches via tx(point)."""
    distinct = len({round(pc["w"], 2) for pc in pieces if pc["w"] is not None})
    by_w = {}
    for pc in pieces:
        segs = by_w.setdefault(weight(pc["w"], maxw, distinct), [])
        x, y = tx(pc["segs"][0][1])
        segs.append(["M", _r(x), _r(y)])
        for s in pc["segs"]:
            pts = [tx(p) for p in s[2:]]
            segs.append(["L" if s[0] == "l" else "C"] + [_r(c) for p in pts for c in p])
        if pc["closed"]:
            segs.append(["Z"])
    return [{"t": "path", "segs": segs, "w": w} for w, segs in sorted(by_w.items())]


def drop_specks(pieces, min_pt):
    return [pc for pc in pieces if max(piece_box(pc)[2] - piece_box(pc)[0], piece_box(pc)[3] - piece_box(pc)[1]) >= min_pt]


def _twins(row):
    """Share of shapes in a row that repeat another's size and outline length: ports and LEDs
    do, letters and digits rarely (digits share a width but not an outline)."""
    classes = []
    for a in row:
        wa, ha = a[2] - a[0], a[3] - a[1]
        if not any(abs(wa - c[2] + c[0]) <= 0.02 * wa + 0.003 and abs(ha - c[3] + c[1]) <= 0.02 * ha + 0.003
                   and abs(a[4] - c[4]) <= 0.03 * a[4] + 0.005 for c in classes):
            classes.append(a)
    return 1 - len(classes) / len(row)


def _rows(boxes, glyph_h=GLYPH_H):
    """Boxes around rows of lettering among closed-shape boxes (inches)."""
    small = [b for b in boxes if b[3] - b[1] <= glyph_h and b[2] - b[0] <= 2 * glyph_h]
    area = lambda b: (b[2] - b[0]) * (b[3] - b[1])  # noqa: E731
    inside = lambda a, o: a[0] >= o[0] - 0.01 and a[1] >= o[1] - 0.01 and a[2] <= o[2] + 0.01 and a[3] <= o[3] + 0.01  # noqa: E731
    glyphs = sorted((b for b in small if not any(inside(b, o) and area(o) > 1.2 * area(b) for o in small)), key=lambda b: b[0])
    used, rows = set(), []
    for i, g in enumerate(glyphs):
        if i in used:
            continue
        row, grew = [g], True
        used.add(i)
        while grew:
            grew = False
            x0, y0, x1, y1 = min(b[0] for b in row), min(b[1] for b in row), max(b[2] for b in row), max(b[3] for b in row)
            for j, b in enumerate(glyphs):
                if j in used:
                    continue
                h, bh = y1 - y0, b[3] - b[1]
                overlap = min(y1, b[3]) - max(y0, b[1])
                gap = max(b[0] - x1, x0 - b[2], 0)
                if overlap >= 0.5 * min(h, bh) and gap <= 0.7 * max(h, bh) and 0.35 <= bh / max(h, 1e-6) <= 2.8:
                    row.append(b)
                    used.add(j)
                    grew = True
        if len(row) < 3:
            continue
        x0, y0, x1, y1 = min(b[0] for b in row), min(b[1] for b in row), max(b[2] for b in row), max(b[3] for b in row)
        if x1 - x0 >= 1.8 * (y1 - y0) and _twins(row) < 0.5:
            rows.append((x0 - 0.01, y0 - 0.01, x1 + 0.01, y1 + 0.01))
    return rows


def drop_text_shapes(pieces, k, glyph_h=GLYPH_H):
    """Lettering drawn as paths: rows of small closed shapes of uneven width. k = inches per point."""
    boxes = [tuple(v * k for v in piece_box(pc)) + (_length(pc) * k,) for pc in pieces]
    closed = [b for b, pc in zip(boxes, pieces) if pc["closed"]]
    rows = _rows(closed, glyph_h) + [(b[1], b[0], b[3], b[2]) for b in _rows([(b[1], b[0], b[3], b[2], b[4]) for b in closed], glyph_h)]
    keep = [pc for b, pc in zip(boxes, pieces)
            if not any(b[0] >= r[0] and b[1] >= r[1] and b[2] <= r[2] and b[3] <= r[3] for r in rows)]
    return keep, len(rows)


def _length(pc):
    return sum(((s[-1][0] - s[1][0]) ** 2 + (s[-1][1] - s[1][1]) ** 2) ** 0.5 for s in pc["segs"])


def seg_count(prims):
    return sum(1 for p in prims for s in p["segs"] if s[0] in ("L", "C"))


