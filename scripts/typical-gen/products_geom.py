"""Segment building for extract-products.py: points to inch segments, polyline thinning, drawn shapes."""
import math

from products_fit import fit_polyline

FIT_ARCS = True
FIT_TOL = 1.0  # arcs and lines sit within the thinning tolerance (0.01 in) of the drawing

K = 0.5523  # cubic handle length for a quarter circle


def _dp(pts, tol):
    """Douglas-Peucker on a polyline (list of (x, y))."""
    if len(pts) < 3:
        return pts
    keep = [False] * len(pts)
    keep[0] = keep[-1] = True
    stack = [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop()
        (ax, ay), (bx, by) = pts[a], pts[b]
        dx, dy = bx - ax, by - ay
        L = math.hypot(dx, dy) or 1e-12
        best, bi = -1.0, -1
        for i in range(a + 1, b):
            px, py = pts[i]
            d = abs(dy * (px - ax) - dx * (py - ay)) / L if L > 1e-9 else math.hypot(px - ax, py - ay)
            if d > best:
                best, bi = d, i
        if best > tol:
            keep[bi] = True
            stack += [(a, bi), (bi, b)]
    return [p for p, k in zip(pts, keep) if k]


def _rev(it):
    return ("l", it[2], it[1]) if it[0] == "l" else ("c", it[4], it[3], it[2], it[1])


def chain(items, tx):
    """Order path items into chains that run end to start, across separate PDF paths.

    CAD exports often write a ring or a profile as many one-piece paths; chained, they
    become one polyline that fit_polyline can turn back into arcs. Items meet where their
    end points (in inches, after tx) coincide; a chain stops at a fork or a free end."""
    def ends(it):
        return tx(it[1]), tx(it[2] if it[0] == "l" else it[4])

    at = {}
    for i, it in enumerate(items):
        a, b = ends(it)
        at.setdefault(a, []).append(i)
        at.setdefault(b, []).append(i)
    used = [False] * len(items)
    out = []

    def walk(i, it):
        run = [it]
        used[i] = True
        while True:
            end = ends(run[-1])[1]
            nxt = [j for j in at.get(end, []) if not used[j]]
            if len(at.get(end, [])) != 2 or not nxt:
                return run
            j = nxt[0]
            used[j] = True
            run.append(items[j] if ends(items[j])[0] == end else _rev(items[j]))

    for i, it in enumerate(items):  # start chains at free ends and forks first
        if not used[i]:
            a, b = ends(it)
            if len(at[a]) != 2:
                out.append(walk(i, it))
            elif len(at[b]) != 2:
                out.append(walk(i, _rev(it)))
    for i, it in enumerate(items):  # what is left are closed loops
        if not used[i]:
            out.append(walk(i, it))
    return [it for run in out for it in run]


def to_segs(items, tx, tol, seen, min_size=0.0):
    """PDF path items to Plot segments (inches), chaining touching pieces and thinning straight runs."""
    subs, run, last = [], [], None
    tail = [None]  # end point of the last emitted piece

    def emit(start, body):
        """Add a piece; join it to the current subpath when it starts where that one ended."""
        if subs and tail[0] == start:
            subs[-1].extend(body)
        else:
            subs.append([["M", *start], *body])
        tail[0] = tuple(body[-1][-2:])

    def flush():
        nonlocal run
        if len(run) >= 2:
            if FIT_ARCS:  # tessellated curves back to true arcs, straight runs to lines
                emit(run[0], [[s[0], *(round(v, 4) for v in s[1:])] for s in fit_polyline(run, tol * FIT_TOL)])
            else:
                pts = _dp(run, tol)
                emit(pts[0], [["L", *p] for p in pts[1:]])
        run = []

    for it in items:
        a = tx(it[1])
        end = tx(it[2] if it[0] == "l" else it[4])
        mid = () if it[0] == "l" else (tx(it[2]), tx(it[3]))
        key = (it[0], a, *mid, end)
        if key in seen or (it[0], end, *mid[::-1], a) in seen or (it[0] == "l" and a == end):
            flush()
            last = None
            continue
        seen.add(key)
        if it[0] == "l":
            if last != a or not run:
                flush()
                run = [a]
            run.append(end)
        else:
            flush()
            emit(a, [["C", *tx(it[2]), *tx(it[3]), *end]])
        last = end
    flush()
    out = []
    for s in subs:
        x0, y0, x1, y1 = bbox(s)
        closed = s[0][1:3] == s[-1][-2:]
        if not closed or max(x1 - x0, y1 - y0) >= min_size:  # small closed loops are specks
            out.extend(s)
    return out


def _r(v):
    return round(v, 4)


def shape_segs(shape):
    """A drawn-from-dimensions shape (inches) to segments."""
    kind, a = shape[0], shape[1:]
    if kind == "rect":
        x, y, w, h = a
        return [["M", x, y], ["L", x + w, y], ["L", x + w, y + h], ["L", x, y + h], ["Z"]]
    if kind == "line":
        return [["M", a[0], a[1]], ["L", a[2], a[3]]]
    if kind == "poly":
        pts = list(zip(a[0::2], a[1::2]))
        return [["M", *pts[0]]] + [["L", *p] for p in pts[1:]] + [["Z"]]
    if kind == "circle":
        cx, cy, r = a
        return ellipse_segs(cx, cy, r, r)
    if kind == "ellipse":
        return ellipse_segs(*a)
    if kind == "halfdown":  # lower half of an ellipse: cx, cy, rx, ry (a dome hanging from y = cy)
        return ellipse_segs(*a)[:3]
    if kind == "rrect":
        x, y, w, h, r = a
        r = min(r, w / 2, h / 2)
        k = r * K
        s = [["M", x + r, y], ["L", x + w - r, y], ["C", x + w - r + k, y, x + w, y + r - k, x + w, y + r]]
        s += [["L", x + w, y + h - r], ["C", x + w, y + h - r + k, x + w - r + k, y + h, x + w - r, y + h]]
        s += [["L", x + r, y + h], ["C", x + r - k, y + h, x, y + h - r + k, x, y + h - r]]
        s += [["L", x, y + r], ["C", x, y + r - k, x + r - k, y, x + r, y], ["Z"]]
        return s
    if kind == "arc":  # cx, cy, r, start deg, end deg (y down, clockwise positive)
        cx, cy, r, a0, a1 = a
        n = max(1, math.ceil(abs(a1 - a0) / 90))
        step = math.radians(a1 - a0) / n
        t = math.radians(a0)
        segs = [["M", cx + r * math.cos(t), cy + r * math.sin(t)]]
        h = 4 / 3 * math.tan(step / 4) * r
        for _ in range(n):
            t2 = t + step
            p0 = (cx + r * math.cos(t), cy + r * math.sin(t))
            p3 = (cx + r * math.cos(t2), cy + r * math.sin(t2))
            c1 = (p0[0] - h * math.sin(t), p0[1] + h * math.cos(t))
            c2 = (p3[0] + h * math.sin(t2), p3[1] - h * math.cos(t2))
            segs.append(["C", *c1, *c2, *p3])
            t = t2
        return segs
    if kind == "pl":  # open polyline: x0, y0, x1, y1, ...
        pts = list(zip(a[0::2], a[1::2]))
        return [["M", *pts[0]]] + [["L", *p] for p in pts[1:]]
    if kind in ("spline", "cspline"):  # smooth curve through points (Catmull-Rom as cubics); cspline closes
        return spline_segs(list(zip(a[0::2], a[1::2])), kind == "cspline")
    if kind == "ellarc":  # cx, cy, rx, ry, start deg, end deg (y down, clockwise positive)
        cx, cy, rx, ry, a0, a1 = a
        return [[s[0], *((cx + (v - cx) * 1) if i % 2 == 0 else (cy + (v - cy) * ry / rx) for i, v in enumerate(s[1:]))]
                for s in shape_segs(["arc", cx, cy, rx, a0, a1])]
    if kind == "path":  # ["M", x, y], ["L", x, y], ["C", ...], ["S", x0, y0, x1, y1, ...] spline from here, ["Z"]
        out = []
        for c in a:
            if c[0] == "S":
                out += spline_segs([tuple(out[-1][-2:])] + list(zip(c[1::2], c[2::2])), False)[1:]
            elif c[0] in ("arc", "ellarc"):  # an arc continuing the path (it should start where the path is)
                out += shape_segs(c)[1:]
            else:
                out.append(list(c))
        return out
    raise ValueError(f"unknown shape {kind}")


def spline_segs(pts, closed=False, tension=0.5):
    """Catmull-Rom curve through pts as cubic segments: a smooth outline fitted to measured points."""
    n = len(pts)
    segs = [["M", *pts[0]]]
    last = n if closed else n - 1
    for i in range(last):
        p0 = pts[(i - 1) % n] if (closed or i > 0) else pts[0]
        p1, p2 = pts[i], pts[(i + 1) % n]
        p3 = pts[(i + 2) % n] if (closed or i + 2 < n) else p2
        k = tension / 3 * 2
        c1 = (p1[0] + (p2[0] - p0[0]) * k / 2, p1[1] + (p2[1] - p0[1]) * k / 2)
        c2 = (p2[0] - (p3[0] - p1[0]) * k / 2, p2[1] - (p3[1] - p1[1]) * k / 2)
        segs.append(["C", *c1, *c2, *p2])
    if closed:
        segs.append(["Z"])
    return segs


def ellipse_segs(cx, cy, rx, ry):
    kx, ky = rx * K, ry * K
    return [["M", cx + rx, cy], ["C", cx + rx, cy + ky, cx + kx, cy + ry, cx, cy + ry],
            ["C", cx - kx, cy + ry, cx - rx, cy + ky, cx - rx, cy], ["C", cx - rx, cy - ky, cx - kx, cy - ry, cx, cy - ry],
            ["C", cx + kx, cy - ry, cx + rx, cy - ky, cx + rx, cy], ["Z"]]


def round_segs(segs):
    return [[s[0], *(_r(v) for v in s[1:])] for s in segs]


def bbox(segs):
    xs = [v for s in segs for v in s[1::2]]
    ys = [v for s in segs for v in s[2::2]]
    return min(xs), min(ys), max(xs), max(ys)
