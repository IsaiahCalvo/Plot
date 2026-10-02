"""Dimension marks for pdf_stencil.py --drop-dims.

A maker's dimension drawing carries, beside the product: dimension and extension lines
(thin, often running past the outline), leaders, arrowheads, centerlines (dash-dot, or
thin lines through a hole's center) and small glyphs printed as shapes (a diameter sign
next to "1.375"). drop_dims() finds them by evidence, never by weight alone:

- a thin line or leader with an end on the clip's edge, at an arrowhead pointing along
  it, or at a dimension number's box;
- a thin straight line that runs past the outline (the heavy line work's box), through a
  circle's center and out of it, or across a hole's edge without ending on it (a center
  mark); any dash-dot line; any line through a circle's center and out both sides;
- a thin line joined end to end, with nothing else at the joint, to one already dropped
  (the other legs of a leader);
- an arrowhead on a dropped line, or out past the outline;
- a small shape (glyph size) touching a dimension number.

The heavy outline is never dropped by the thin-line rules; any line is dropped when an
arrowhead at its end points along it. All lengths are PDF points.
"""
import math
import re

from pdf_stencil_geom import _bez, piece_box

ARROW_PT = 12.0  # arrowheads are smaller than this
DIM_WORD = re.compile(r"\d|[Ø⌀∅″”\"]|^\(?(mm|in|cm|dia|typ|r)\.?\)?$", re.I)


def dim_words(page, clip, pad=24.0):
    """Boxes of printed dimension text near the clip (numbers, units, a diameter sign)."""
    import pymupdf  # noqa: PLC0415  only for the Rect
    r = pymupdf.Rect(clip.x0 - pad, clip.y0 - pad, clip.x1 + pad, clip.y1 + pad)
    return [tuple(w[:4]) for w in page.get_text("words", clip=r) if DIM_WORD.search(w[4])]


def _sub(a, b):
    return (a[0] - b[0], a[1] - b[1])


def _unit(v):
    n = math.hypot(*v)
    return (v[0] / n, v[1] / n) if n > 1e-9 else (0.0, 0.0)


def _size(b):
    return max(b[2] - b[0], b[3] - b[1])


def _box_gap(p, b):
    """Distance from point p to box b (0 inside)."""
    return math.hypot(max(b[0] - p[0], 0, p[0] - b[2]), max(b[1] - p[1], 0, p[1] - b[3]))


def _boxes_gap(a, b):
    return math.hypot(max(b[0] - a[2], 0, a[0] - b[2]), max(b[1] - a[3], 0, a[1] - b[3]))


def _thin(pc, maxw):
    return pc["w"] is not None and not pc.get("fill") and pc["w"] < 0.75 * maxw


def _lines_only(pc):
    return all(s[0] == "l" for s in pc["segs"])


def split_runs(pc):
    """An open piece of straight segments cut at its corners into straight runs (point lists),
    or None when it is not such a piece or would fall into many bits (a clipped curve)."""
    if pc["closed"] or pc.get("fill") or pc["w"] is None or not _lines_only(pc):
        return None
    pts = [pc["segs"][0][1]] + [s[-1] for s in pc["segs"]]
    runs = [[pts[0], pts[1]]]
    for p in pts[2:]:
        u, v = _sub(runs[-1][-1], runs[-1][0]), _sub(p, runs[-1][-1])
        nu, nv = math.hypot(*u), math.hypot(*v)
        bend = nu > 0.5 and nv > 0.5 and abs(u[0] * v[1] - u[1] * v[0]) / (nu * nv) > 0.02
        if bend or (nu > 0.5 and nv > 0.5 and u[0] * v[0] + u[1] * v[1] < 0):
            runs.append([runs[-1][-1], p])
        else:
            runs[-1].append(p)
    return runs if len(runs) <= 8 else None


def _as_piece(pc, run):
    return {**pc, "closed": False, "segs": [("l", a, b) for a, b in zip(run, run[1:])]}


def _ends(pc):
    """[(end point, outward direction)] for an open piece's two ends."""
    s0, s1 = pc["segs"][0], pc["segs"][-1]
    return [(s0[1], _unit(_sub(s0[1], s0[2] if s0[0] == "l" else s0[2]))),
            (s1[-1], _unit(_sub(s1[-1], s1[1] if s1[0] == "l" else s1[-2])))]


def arrowhead(pc, maxw):
    """(tip, axis, size, box) when pc is an arrowhead: a small filled wedge, or a thin open V."""
    b = piece_box(pc)
    size = _size(b)
    if not 0.2 <= size < ARROW_PT or not _lines_only(pc):
        return None
    if pc.get("fill") or pc["w"] is None or (pc["closed"] and _thin(pc, maxw)):
        pts = []
        for s in pc["segs"]:
            for p in (s[1], s[2]):
                if all(math.dist(p, q) > 0.08 * size for q in pts):
                    pts.append(p)
        if len(pts) not in (3, 4):  # a wedge, or a wedge with a notch in its back
            return None
        tip = max(pts, key=lambda p: sum(math.dist(p, q) for q in pts))
        rest = sorted((p for p in pts if p is not tip), key=lambda p: -math.dist(p, tip))
        base = rest[:2]
        if len(rest) == 3 and not _in_triangle(rest[2], tip, *base):
            return None  # a box or a slant (a digit's stroke), not a notched wedge
    elif _thin(pc, maxw) and not pc["closed"] and len(pc["segs"]) == 2:
        tip, base = pc["segs"][0][2], [pc["segs"][0][1], pc["segs"][1][2]]
    else:
        return None
    mid = ((base[0][0] + base[1][0]) / 2, (base[0][1] + base[1][1]) / 2)
    if math.dist(tip, mid) < 0.6 * math.dist(*base):
        return None  # blunt: a dot or a tick, not an arrow
    return tip, _unit(_sub(tip, mid)), size, b


def _in_triangle(p, a, b, c):
    def side(u, v, w):
        return (v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0])
    s = [side(a, b, p), side(b, c, p), side(c, a, p)]
    return all(v >= 0 for v in s) or all(v <= 0 for v in s)


def _circles(pieces):
    """(center, radius) of closed round shapes: holes and knockouts."""
    out = []
    for pc in pieces:
        b = piece_box(pc)
        w, h = b[2] - b[0], b[3] - b[1]
        if pc["closed"] and any(s[0] == "c" for s in pc["segs"]) and min(w, h) >= 2 and 0.85 <= w / h <= 1.18:
            out.append((((b[0] + b[2]) / 2, (b[1] + b[3]) / 2), (w + h) / 4))
    return out


def _through_circle(a, b, circles, both=False):
    """A straight line a-b through a circle's center and out past its edge (a centerline);
    both: out past it on both sides."""
    d = _unit(_sub(b, a))
    for c, r in circles:
        off = abs((c[0] - a[0]) * d[1] - (c[1] - a[1]) * d[0])
        t = [(p[0] - c[0]) * d[0] + (p[1] - c[1]) * d[1] for p in (a, b)]
        out = (min(t) < -1.05 * r and max(t) > 1.05 * r) if both else (min(t) < -1.05 * r or max(t) > 1.05 * r)
        if off <= max(0.08 * r, 0.3) and min(t) < 0 < max(t) and out:
            return True
    return False


def _rings(pieces, maxw):
    """Closed round-cornered shapes that are not thin (holes, keyholes, knockouts) as (box, polyline)."""
    out = []
    for pc in pieces:
        if pc["closed"] and not _thin(pc, maxw) and not pc.get("fill") and any(s[0] == "c" for s in pc["segs"]):
            pts = [pc["segs"][0][1]]
            for s in pc["segs"]:
                pts += [s[2]] if s[0] == "l" else [_bez(*s[1:], t / 8) for t in range(1, 9)]
            out.append((piece_box(pc), pts))
    return out


def _cross(a, b, p, q):
    """Where segments a-b and p-q cross, as the share t along a-b, or None."""
    d, e = _sub(b, a), _sub(q, p)
    den = d[0] * e[1] - d[1] * e[0]
    if abs(den) < 1e-9:
        return None
    w = _sub(p, a)
    t, u = (w[0] * e[1] - w[1] * e[0]) / den, (w[0] * d[1] - w[1] * d[0]) / den
    return t if 0 <= t <= 1 and 0 <= u <= 1 else None


def _crosses_ring(a, b, rings):
    """A thin straight line laid across a hole's edge, not ending on it (a center mark or a
    centerline): the product's own thin lines end at an edge."""
    L = math.dist(a, b)
    if L < 1e-6:
        return False
    for box, pts in rings:
        if max(a[0], b[0]) < box[0] or min(a[0], b[0]) > box[2] or max(a[1], b[1]) < box[1] or min(a[1], b[1]) > box[3]:
            continue
        ts = [t for p, q in zip(pts, pts[1:]) if (t := _cross(a, b, p, q)) is not None]
        if any(0.6 / L < t < 1 - 0.6 / L for t in ts):
            return True
    return False


def _dash_dot(pc):
    d = pc.get("dash")
    return bool(d) and len(d) >= 4 and min(d[0::2]) < 0.4 * max(d[0::2])


def _outline_box(pieces, maxw):
    """Box around the heavy line work (the product's outline), or None when the view has one weight."""
    if not any(_thin(pc, maxw) for pc in pieces):
        return None
    heavy = [piece_box(pc) for pc in pieces if pc["w"] is not None and not pc.get("fill") and pc["w"] >= 0.75 * maxw]
    big = max((_size(b) for b in heavy), default=0)
    heavy = [b for b in heavy if _size(b) >= 0.15 * big]  # not the glyphs
    if not heavy:
        return None
    return (min(b[0] for b in heavy), min(b[1] for b in heavy), max(b[2] for b in heavy), max(b[3] for b in heavy))


def drop_dims(pieces, clip, maxw, words=(), glyphs=True):
    """Pieces without the dimension marks. words: dimension text boxes (dim_words, or rows of
    lettering drawn as shapes); glyphs: also drop small shapes touching those boxes (True), or
    only those out past the outline ("outside": the product's own lettering keeps its marks)."""
    r = (clip.x0, clip.y0, clip.x1, clip.y1)
    body = _outline_box(pieces, maxw)
    tol = max(1.5, 0.01 * math.hypot(r[2] - r[0], r[3] - r[1]))
    circles = _circles(pieces)
    rings = _rings(pieces, maxw)
    work = []  # (piece, True when it is one straight run of an open line)
    for pc in pieces:
        runs = split_runs(pc)
        work += [(_as_piece(pc, run), True) for run in runs] if runs else [(pc, False)]
    arrows = {i: a for i, (pc, _) in enumerate(work) if (a := arrowhead(pc, maxw))}

    def edge(p):
        return min(abs(p[0] - r[0]), abs(p[0] - r[2]), abs(p[1] - r[1]), abs(p[1] - r[3])) <= 0.1

    def out(p):
        return body is not None and (p[0] < body[0] - tol or p[0] > body[2] + tol or p[1] < body[1] - tol or p[1] > body[3] + tol)

    def at_arrow(p, d):
        for i, (_tip, axis, size, b) in arrows.items():
            if _box_gap(p, b) <= max(0.6, 0.25 * size) and abs(d[0] * axis[0] + d[1] * axis[1]) >= 0.9:
                return i
        return None

    def at_word(p):
        return any(_box_gap(p, w) <= max(1.5, 0.6 * min(w[2] - w[0], w[3] - w[1])) for w in words)

    drop, used = set(), set()
    for i, (pc, run) in enumerate(work):
        if i in arrows or not run:
            continue
        ends = _ends(pc)
        hits = {h for h in (at_arrow(p, d) for p, d in ends) if h is not None}
        a, b = ends[0][0], ends[1][0]
        thin = _thin(pc, maxw)
        if hits or _dash_dot(pc) or _through_circle(a, b, circles, both=True) or (thin and (any(edge(p) or at_word(p) or out(p) for p in (a, b))
                                              or _through_circle(a, b, circles) or _crosses_ring(a, b, rings))):
            drop.add(i)
            used |= hits
    drop |= _follow(work, drop, maxw)
    for i, (_tip, _axis, _size_, b) in arrows.items():
        if i in used or (body and (b[2] < body[0] or b[0] > body[2] or b[3] < body[1] or b[1] > body[3])):
            drop.add(i)
    if glyphs:
        for i, (pc, _) in enumerate(work):
            b = piece_box(pc)
            if glyphs == "outside" and body and not (b[2] < body[0] or b[0] > body[2] or b[3] < body[1] or b[1] > body[3]):
                continue
            for w in words:
                h = min(w[2] - w[0], w[3] - w[1])
                if _size(b) <= min(1.6 * h, 14) and _boxes_gap(b, w) <= 0.8 * h:
                    drop.add(i)
                    break
    return [pc for i, (pc, _) in enumerate(work) if i not in drop]


def _follow(work, drop, maxw, tol=0.6):
    """Thin straight runs joined end to end to a dropped run, with nothing else at the joint
    (a leader's other legs). The outline's corners have three ends, so they stop it."""
    ends = [(i, p) for i, (pc, _) in enumerate(work) if not pc["closed"] for p, _d in _ends(pc)]
    more, grew = set(), True
    while grew:
        grew = False
        gone = drop | more
        for i, (pc, run) in enumerate(work):
            if i in gone or not run or not _thin(pc, maxw):
                continue
            for p, _d in _ends(pc):
                near = {j for j, q in ends if j != i and math.dist(p, q) <= tol}
                if len(near) == 1 and near <= gone:
                    more.add(i)
                    grew = True
                    break
    return more
