"""Polyline to clean line work: straight runs stay lines, tessellated curves become true arcs.

CAD exports (Axis, Verkada, Schlage) draw circles and fillets as hundreds of tiny
straight pieces. Thinning those to a tolerance leaves visible facets, so a run of
points that sits on one circle (within tol, turning steadily one way in small steps)
is replaced by that circle's arc, written as cubic segments. Three points always fit
a circle, so an arc needs at least MIN_PTS points and every turn under MAX_TURN degrees:
a drawn corner stays a corner.
"""
import math

import numpy as np

MIN_PTS = 6
MAX_TURN = 20.0  # degrees between consecutive pieces of a tessellated curve
MAX_R = 60.0  # inches: flatter than this is a line


def circle_fit(p):
    """Least-squares circle (Kasa) through points p (n x 2): (cx, cy, r) or None."""
    x, y = p[:, 0], p[:, 1]
    a = np.column_stack([x, y, np.ones(len(p))])
    b = x * x + y * y
    try:
        c, *_ = np.linalg.lstsq(a, b, rcond=None)
    except np.linalg.LinAlgError:
        return None
    cx, cy = c[0] / 2, c[1] / 2
    r2 = c[2] + cx * cx + cy * cy
    if r2 <= 0:
        return None
    return cx, cy, math.sqrt(r2)


def _turns(p):
    d = np.diff(p, axis=0)
    ang = np.arctan2(d[:, 1], d[:, 0])
    t = np.diff(ang)
    return (t + np.pi) % (2 * np.pi) - np.pi


def _line_ok(p, tol):
    a, b = p[0], p[-1]
    d = b - a
    L = math.hypot(*d)
    if L < 1e-9:
        return False
    dist = np.abs(d[1] * (p[:, 0] - a[0]) - d[0] * (p[:, 1] - a[1])) / L
    if dist.max() > tol:
        return False
    # A run that doubles back along itself (drawn there and back) is not one line: every
    # point must project between the ends, or the overshoot is lost.
    t = (d[0] * (p[:, 0] - a[0]) + d[1] * (p[:, 1] - a[1])) / L
    return t.min() >= -tol and t.max() <= L + tol and np.all(np.diff(t) >= -tol)


def _sweep(p, cx, cy):
    """Unwrapped polar angles of p about (cx, cy)."""
    return np.unwrap(np.arctan2(p[:, 1] - cy, p[:, 0] - cx))


def _arc_ok(p, tol):
    """(cx, cy, r) when p runs along one circle one way round, within tol; else None.

    The drawing's points can sit on a coarse grid (a staircase), so the test is the
    distance to the fitted circle and a steady sweep about its center, not the turn
    between pieces."""
    if len(p) < MIN_PTS:
        return None
    c = circle_fit(p)
    if not c or c[2] > MAX_R or c[2] < 3 * tol:
        return None
    cx, cy, r = c
    if np.abs(np.hypot(p[:, 0] - cx, p[:, 1] - cy) - r).max() > tol:
        return None
    d = np.diff(_sweep(p, cx, cy))
    slack = tol / r
    if not (np.all(d > -slack) or np.all(d < slack)):
        return None
    if abs(d.sum()) < 4 * slack:  # no real sweep: a short straight piece
        return None
    # The drawing's chord between two points must also lie on the arc: a long straight
    # edge between two fillets has only its end points, which a big circle can pass through.
    if np.any(r * (1 - np.cos(np.minimum(np.abs(d), math.pi) / 2)) > tol) or np.abs(d).max() > math.radians(3 * MAX_TURN):
        return None
    return c


def arc_segs(cx, cy, r, a0, sweep):
    """Cubic segments of a circular arc from angle a0 (radians) sweeping `sweep` (signed)."""
    n = max(1, math.ceil(abs(sweep) / (math.pi / 2) - 1e-9))
    step = sweep / n
    h = 4 / 3 * math.tan(step / 4) * r
    out, t = [], a0
    for _ in range(n):
        t2 = t + step
        p0 = (cx + r * math.cos(t), cy + r * math.sin(t))
        p3 = (cx + r * math.cos(t2), cy + r * math.sin(t2))
        c1 = (p0[0] - h * math.sin(t), p0[1] + h * math.cos(t))
        c2 = (p3[0] + h * math.sin(t2), p3[1] - h * math.cos(t2))
        out.append(["C", *c1, *c2, *p3])
        t = t2
    return out


def _longest(p, i, ok, first=1):
    """Largest j so that ok(p[i:j+1]) holds, by doubling then bisection (ok is near-monotone
    from `first` points on: an arc needs MIN_PTS before it can hold at all)."""
    n = len(p)
    lo, step = i + 1, 1
    if first > 1:  # short prefixes of a small circle fit badly: take the first length that holds
        k = next((k for k in range(first, min(n - i, first + 12) + 1) if ok(p[i:i + k])), None)
        if k is None:
            return i
        lo = i + k - 1
    while lo + step < n and ok(p[i:lo + step + 1]):
        lo += step
        step *= 2
    hi = min(n - 1, lo + step)
    while hi > lo:
        mid = (lo + hi + 1) // 2
        if ok(p[i:mid + 1]):
            lo = mid
        else:
            hi = mid - 1
    return lo


def fit_polyline(pts, tol=0.004):
    """Points (inches) to segments after the start point: ["L", x, y] and ["C", ...] arcs."""
    p = np.asarray(pts, float)
    if len(p) < 3:
        return [["L", *map(float, q)] for q in p[1:]]
    closed = math.dist(p[0], p[-1]) < 1e-6
    if closed and len(p) >= 12:  # a whole tessellated circle
        c = _arc_ok(p[:-1], tol)
        if c and abs(_sweep(p, c[0], c[1])[-1] - _sweep(p, c[0], c[1])[0]) > 6:
            cx, cy, r = c
            a0 = math.atan2(p[0][1] - cy, p[0][0] - cx)
            sign = 1 if _sweep(p, cx, cy)[-1] > _sweep(p, cx, cy)[0] else -1
            segs = arc_segs(cx, cy, r, a0, sign * 2 * math.pi)
            segs[-1][-2:] = [float(p[-1][0]), float(p[-1][1])]  # closes exactly on the start point
            return segs
    out, i = [], 0
    while i < len(p) - 1:
        jl = _longest(p, i, lambda q: _line_ok(q, tol))
        ja = _longest(p, i, lambda q: _arc_ok(q, tol) is not None, MIN_PTS) if len(p) - i >= MIN_PTS else i
        if ja > jl and ja - i + 1 >= MIN_PTS:
            q = p[i:ja + 1]
            cx, cy, r = _arc_ok(q, tol)
            a0 = math.atan2(q[0][1] - cy, q[0][0] - cx)
            a1 = math.atan2(q[-1][1] - cy, q[-1][0] - cx)
            sw = _sweep(q, cx, cy)
            segs = arc_segs(cx, cy, r, a0, float(sw[-1] - sw[0]))
            segs[-1][-2:] = [float(q[-1][0]), float(q[-1][1])]  # end exactly on the next piece
            segs[0] = ["C", float(q[0][0]) + (segs[0][1] - (cx + r * math.cos(a0))),
                       float(q[0][1]) + (segs[0][2] - (cy + r * math.sin(a0))), *segs[0][3:]]
            out += segs
            i = ja
        else:
            out.append(["L", float(p[jl][0]), float(p[jl][1])])
            i = jl
    return out
