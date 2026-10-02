"""Geometry for pdf_stencil.py: read a PDF view's vector line work, clip it, chain it into paths.

Everything here is in PDF points (page origin top left, y down) until to_view() turns
pieces into inches. A piece is {"w": stroke width in points or None for a fill-only
shape, "closed": bool, "segs": [("l", p0, p1) | ("c", p0, c1, c2, p1), ...],
"dash": dash lengths or None, "fill": bool (painted inside, like an arrowhead)}.
"""
import math

EPS = 0.05  # points: ends closer than this join


def _pt(p):
    return (float(p.x), float(p.y))


def _bez(p0, c1, c2, p1, t):
    u = 1 - t
    return (u**3 * p0[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t**3 * p1[0],
            u**3 * p0[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t**3 * p1[1])


def _inside(p, r):
    return r[0] - EPS <= p[0] <= r[2] + EPS and r[1] - EPS <= p[1] <= r[3] + EPS


def _clip_line(a, b, r):
    """Liang-Barsky: the part of a-b inside r, or None."""
    dx, dy = b[0] - a[0], b[1] - a[1]
    t0, t1 = 0.0, 1.0
    for p, q in ((-dx, a[0] - r[0]), (dx, r[2] - a[0]), (-dy, a[1] - r[1]), (dy, r[3] - a[1])):
        if abs(p) < 1e-12:
            if q < 0:
                return None
            continue
        t = q / p
        if p < 0:
            t0 = max(t0, t)
        else:
            t1 = min(t1, t)
        if t0 > t1:
            return None
    return ((a[0] + t0 * dx, a[1] + t0 * dy), (a[0] + t1 * dx, a[1] + t1 * dy))


def _items(d):
    """A drawing's items as ("l", a, b) / ("c", a, c1, c2, b), rectangles and quads as lines."""
    out = []
    for it in d["items"]:
        k = it[0]
        if k == "l":
            out.append(("l", _pt(it[1]), _pt(it[2])))
        elif k == "c":
            out.append(("c", _pt(it[1]), _pt(it[2]), _pt(it[3]), _pt(it[4])))
        elif k in ("re", "qu"):
            q = it[1].quad if k == "re" else it[1]
            ps = [_pt(q.ul), _pt(q.ur), _pt(q.lr), _pt(q.ll)]
            out += [("l", ps[i], ps[(i + 1) % 4]) for i in range(4)]
    return out


def _clip(seg, r):
    if all(_inside(p, r) for p in seg[1:]):
        return [seg]
    if seg[0] == "l":
        c = _clip_line(seg[1], seg[2], r)
        return [("l", c[0], c[1])] if c else []
    pts = [_bez(*seg[1:], t / 12) for t in range(13)]  # a curve cut by the clip becomes a short polyline
    out = []
    for a, b in zip(pts, pts[1:]):
        c = _clip_line(a, b, r)
        if c:
            out.append(("l", c[0], c[1]))
    return out


def _rev(s):
    return (s[0],) + tuple(reversed(s[1:]))


def _key(p, tol):
    return (round(p[0] / tol), round(p[1] / tol))


def _chain(segs, closed_hint, tol=EPS):
    """Join segments that share ends into runs, in any order and either direction (data sheets
    often store a drawing as loose, unordered lines). Ends closer than tol join; a gap wider
    than EPS gets a short bridge (a heavy stroke's round caps hide such gaps on the page)."""
    grid = {}
    for i, s in enumerate(segs):
        for p in (s[1], s[-1]):
            grid.setdefault(_key(p, tol), []).append(i)

    def near(p):
        kx, ky = _key(p, tol)
        cand = [j for dx in (-1, 0, 1) for dy in (-1, 0, 1) for j in grid.get((kx + dx, ky + dy), [])]
        return sorted({j for j in cand if min(math.dist(segs[j][1], p), math.dist(segs[j][-1], p)) <= tol},
                      key=lambda j: min(math.dist(segs[j][1], p), math.dist(segs[j][-1], p)))

    degree = [(len(near(s[1])), len(near(s[-1]))) for s in segs]
    used = [False] * len(segs)

    def step(p):
        for j in near(p):
            if not used[j]:
                used[j] = True
                s = segs[j] if math.dist(segs[j][1], p) <= math.dist(segs[j][-1], p) else _rev(segs[j])
                return [("l", p, s[1]), s] if math.dist(p, s[1]) > EPS else [s]
        return None

    # start at loose ends first, so open lines are walked end to end
    order = sorted(range(len(segs)), key=lambda i: min(degree[i]) != 1)
    out = []
    for i in order:
        if used[i]:
            continue
        used[i] = True
        s = segs[i] if degree[i][0] == 1 or degree[i][1] != 1 else _rev(segs[i])
        run = [s]
        while (n := step(run[-1][-1])) is not None:
            run += n
        while (n := step(run[0][1])) is not None:
            run[:0] = [_rev(x) for x in reversed(n)]
        closed = math.dist(run[0][1], run[-1][-1]) <= tol and (closed_hint or len(run) > 2)
        out.append((closed, run))
    return out


def _drawings(page):
    """Painted paths with the clip box in force for each (PDF clip paths, as their bounding box).
    Art pasted twice and clipped away (common in data sheets) is visible only inside its clip."""
    stack = {}
    for d in page.get_drawings(extended=True):
        lvl = d.get("level", 0)
        for k in [k for k in stack if k >= lvl]:
            del stack[k]
        if d["type"] in ("clip", "group"):
            if d["type"] == "clip" and d.get("scissor") is not None:
                stack[lvl] = d["scissor"]
            continue
        sc = None
        for r in stack.values():
            sc = r if sc is None else (sc & r)
        yield d, sc


def _dash(s):
    """A stroke's dash pattern as a tuple of lengths (points), or None for a solid line."""
    nums = [float(v) for v in str(s or "").split("]")[0].strip("[ ").split() if v]
    return tuple(round(v, 2) for v in nums) if any(nums) else None


def lift(page, clip):
    """Every stroked or filled shape that shows inside clip, cut to it. Text is never read.
    Lines of one style are chained across drawings: some PDFs split one outline over many."""
    groups, seen = {}, set()
    for d, sc in _drawings(page):
        view = clip & sc if sc is not None else clip
        r = (view.x0, view.y0, view.x1, view.y1)
        if r[2] <= r[0] or r[3] <= r[1]:
            continue
        dr = d["rect"]
        if dr.x1 < r[0] or dr.x0 > r[2] or dr.y1 < r[1] or dr.y0 > r[3]:
            continue
        stroked = "s" in (d.get("type") or "")
        if stroked and d.get("color") and min(d["color"]) > 0.92:
            continue  # white strokes knock out, they are not line work
        if not stroked and (not d.get("fill") or min(d["fill"]) > 0.92):
            continue  # white fills are paper
        if (d.get("stroke_opacity") if stroked else d.get("fill_opacity")) == 0:
            continue  # invisible
        w = round(float(d.get("width") or 0), 3) if stroked else None
        style = (w, _dash(d.get("dashes")) if stroked else None, "f" in (d.get("type") or ""))
        segs = groups.setdefault(style, [])
        for it in _items(d):
            for c in _clip(it, r):
                if c[0] == "l":
                    a_, b_ = sorted([(round(c[1][0], 2), round(c[1][1], 2)), (round(c[2][0], 2), round(c[2][1], 2))])
                    key = (style, a_, b_)
                else:
                    key = (style,) + tuple(round(v, 2) for p in c[1:] for v in p)
                if key in seen:
                    continue  # the same line drawn twice
                seen.add(key)
                if math.dist(c[1], c[-1]) > 1e-6 or c[0] == "c":
                    segs.append(c)
    pieces = []
    for (w, dash, filled), segs in groups.items():
        for closed, run in _chain(segs, filled or w is None, max(EPS, 0.75 * w) if w else EPS):
            pieces.append({"w": w, "closed": closed, "segs": run, "dash": dash, "fill": filled})
    return pieces


def bbox(pieces):
    """Box around all pieces, curves included, or None."""
    bs = [piece_box(pc) for pc in pieces]
    return (min(b[0] for b in bs), min(b[1] for b in bs), max(b[2] for b in bs), max(b[3] for b in bs)) if bs else None


def piece_box(pc):
    pts = [p for s in pc["segs"] for p in ((s[1], s[-1]) if s[0] == "l" else [_bez(*s[1:], t / 4) for t in range(5)])]
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    return (min(xs), min(ys), max(xs), max(ys))
