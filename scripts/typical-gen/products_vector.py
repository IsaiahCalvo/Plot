"""Lift one view of vector art from a maker's PDF (extract-products.py), and clean stray marks."""
import math
import statistics

import pymupdf

from products_geom import chain, round_segs, to_segs
from products_lib import components, is_dimension, label_scale, union, view_paths

TOL = 0.01  # inches: polyline thinning tolerance at full size
MIN_PART = 0.12  # inches: smaller paths are specks, not outline
STRAY = 0.25  # inches: a lone straight stroke shorter than this is a leftover mark
TOUCH = 0.03  # inches


def place(page, clip, k_hint, entry, name):
    """Returns (view, inches per point, how scaled, dims dropped, art box in shown page points)."""
    ic = entry.get("itemClip", False)
    paths = view_paths(page, clip, ic.get(name, False) if isinstance(ic, dict) else ic)
    # Exclude boxes drop the pieces lying wholly inside them (thin boxes over center and
    # extension lines), or with "excludeMid" every piece whose midpoint falls inside.
    mid = entry.get("excludeMid", False)
    for ex in entry.get("exclude", {}).get(name, []):
        exr = pymupdf.Rect(ex)
        kept = []
        for p in paths:
            items = [it for it in p["items"] if not (exr.contains((it[1] + it[-1]) / 2) if mid else all(exr.contains(q) for q in it[1:]))]
            if items:
                pts = [q for it in items for q in it[1:]]
                p = {**p, "items": items, "rect": pymupdf.Rect(min(q.x for q in pts), min(q.y for q in pts), max(q.x for q in pts), max(q.y for q in pts))}
                kept.append(p)
        paths = kept
    if entry.get("minWidth"):  # the product drawn heavier than its dimension and center lines
        paths = [p for p in paths if p["width"] >= entry["minWidth"]]
    if not paths:
        raise SystemExit(f"{entry['id']} {name}: no vector paths in clip {clip}")
    if entry.get("prune"):
        paths = prune_dangling(paths, entry.get("pruneTol", 1.0))
    comps = components(paths)
    keep_dims = entry.get("keepDims", False)
    dims = [] if keep_dims else [c for c in comps if is_dimension(c)]
    body = [c for c in comps if keep_dims or not is_dimension(c)]
    if not body:
        raise SystemExit(f"{entry['id']} {name}: everything looked like a dimension line")
    bb = pymupdf.Rect(body[0]["rect"])
    for c in body:
        bb = union(bb, c["rect"])
    fit = entry.get("fit", {}).get(name)
    ky = None
    if fit and fit[0] == "wh":  # template not to scale: fit both published sizes
        k, ky = fit[1] / bb.width, fit[2] / bb.height
        how = f"fit w={fit[1]} h={fit[2]} in"
    elif fit:
        k = fit[1] / (bb.width if fit[0] == "w" else bb.height)
        how = f"fit {fit[0]}={fit[1]} in"
    elif entry.get("scale"):
        k, how = entry["scale"], "fixed scale"
    else:
        ks = label_scale(page, dims) or k_hint
        if not ks:
            raise SystemExit(f"{entry['id']} {name}: no dimension label found; add a fit")
        k, how = statistics.median(ks), f"labels ({len(ks)})"
    ky = ky or k
    flip_x = entry.get("flipX", {}).get(name, False)
    flip_y = entry.get("flipY", {}).get(name, False)

    def tx(p):
        x = (bb.x1 - p.x) if flip_x else (p.x - bb.x0)
        y = (bb.y1 - p.y) if flip_y else (p.y - bb.y0)
        return (round(x * k, 4), round(y * ky, 4))

    min_pt = entry.get("minPart", MIN_PART) / k
    paths = [p for c in body if max(c["rect"].width, c["rect"].height) >= min_pt for p in c["paths"]]
    maxw = max((p["width"] for p in paths), default=0) or 1
    groups, seen = {}, set()
    for p in paths:
        groups.setdefault(0.35 if p["width"] >= 0.75 * maxw else 0.18, []).extend(p["items"])
    by_w = {w: to_segs(chain(items, tx), tx, TOL, seen, min_pt * k) for w, items in groups.items()}
    by_w = {w: true_circles(s) for w, s in by_w.items()}
    prims = [{"t": "path", "segs": round_segs(s), "w": w} for w, s in sorted(by_w.items(), reverse=True) if s]
    size = [round(bb.width * k, 3), round(bb.height * ky, 3)]
    if entry.get("heavyOuter"):  # drawn at one stroke width: only the long outline runs print heavy, detail light
        prims = heavy_outer(prims, size, entry["heavyOuter"])
    return {"size": size, "prims": prims}, k, how, len(dims), [bb.x0, bb.y0, bb.x1, bb.y1]


def heavy_outer(prims, size, frac):
    """Subpaths spanning at least `frac` of the view's width or height print heavy; the rest light."""
    heavy, light = [], []
    for p in prims:
        for sp in subpaths(p["segs"]):
            pts = _pts(sp)
            if not pts:
                continue
            b = _bbox(pts)
            big = (b[2] - b[0]) >= frac * size[0] or (b[3] - b[1]) >= frac * size[1]
            (heavy if big else light).extend(sp)
    out = [{"t": "path", "segs": heavy, "w": 0.35}] if heavy else []
    return out + ([{"t": "path", "segs": light, "w": 0.18}] if light else [])


def true_circles(segs, tol=0.004):
    """A closed subpath whose points all sit on one circle (a CAD ring written as many short
    chords) becomes that circle as four cubic arcs, so it prints round instead of faceted."""
    import numpy as np
    from products_fit import arc_segs, circle_fit
    out = []
    for sp in subpaths(segs):
        pts = np.array(_pts(sp))
        closed = len(pts) >= 8 and math.dist(pts[0], pts[-1]) < 1e-4
        c = circle_fit(pts) if closed else None
        if c and c[2] > 0.05 and np.abs(np.hypot(pts[:, 0] - c[0], pts[:, 1] - c[1]) - c[2]).max() <= tol:
            ang = np.unwrap(np.arctan2(pts[:, 1] - c[1], pts[:, 0] - c[0]))
            if abs(ang[-1] - ang[0]) > 6 and np.abs(np.diff(ang)).max() < math.radians(30):  # no long chords
                cx, cy, r = c
                out += [["M", cx + r, cy]] + arc_segs(cx, cy, r, 0.0, 2 * math.pi)
                continue
        out += sp
    return out


def _item_pts(it):
    """A path item as a polyline of page points (curves sampled)."""
    if it[0] == "l":
        return [(it[1].x, it[1].y), (it[2].x, it[2].y)]
    p0, p1, p2, p3 = it[1:5]
    out = []
    for i in range(9):
        t = i / 8
        u = 1 - t
        out.append((u**3 * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t**3 * p3.x,
                    u**3 * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t**3 * p3.y))
    return out


def prune_dangling(paths, tol):
    """Drop extension and door lines: straight pieces with an end that touches nothing, repeatedly.

    A product's outline closes on itself; the leader, extension and door-edge lines a
    data sheet draws around it run out into empty paper, so peeling off every straight
    piece with a free end (and then whatever that frees) leaves the product."""
    items = [(pi, ii, it, _item_pts(it)) for pi, p in enumerate(paths) for ii, it in enumerate(p["items"])]
    alive = [True] * len(items)
    boxes = [(min(x for x, _ in q) - tol, min(y for _, y in q) - tol, max(x for x, _ in q) + tol, max(y for _, y in q) + tol) for *_, q in items]

    def touches(pt, j):
        b = boxes[j]
        if not (b[0] <= pt[0] <= b[2] and b[1] <= pt[1] <= b[3]):
            return False
        q = items[j][3]
        return any(_seg_dist(pt, a, c) < tol for a, c in zip(q, q[1:]))

    for _ in range(12):
        dead = []
        for i, (pi, ii, it, q) in enumerate(items):
            if not alive[i] or it[0] != "l":
                continue
            for end in (q[0], q[-1]):
                if not any(alive[j] and j != i and touches(end, j) for j in range(len(items))):
                    dead.append(i)
                    break
        if not dead:
            break
        for i in dead:
            alive[i] = False
    out = []
    for pi, p in enumerate(paths):
        keep = [it for (pj, ii, it, q), a in zip(items, alive) if pj == pi and a]
        if keep:
            pts = [pt for it in keep for pt in it[1:]]
            out.append({**p, "items": keep, "rect": pymupdf.Rect(min(v.x for v in pts), min(v.y for v in pts), max(v.x for v in pts), max(v.y for v in pts))})
    return out


def subpaths(segs):
    out = []
    for s in segs:
        if s[0] == "M" or not out:
            out.append([])
        out[-1].append(s)
    return out


def _pts(sp):
    """A subpath's points, curves sampled (their control points lie off the line work)."""
    out = []
    for s in sp:
        if s[0] == "C" and out:
            (x0, y0), (x1, y1, x2, y2, x3, y3) = out[-1], s[1:]
            for t in (0.25, 0.5, 0.75, 1.0):
                u = 1 - t
                out.append((u**3 * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t**3 * x3,
                            u**3 * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t**3 * y3))
        else:
            out += [(s[i], s[i + 1]) for i in range(1, len(s) - 1, 2)]
    return out


def _line(sp):
    """A single straight stroke: ((x0, y0), (x1, y1)), else None."""
    if len(sp) == 2 and sp[1][0] == "L":
        return (tuple(sp[0][1:3]), tuple(sp[1][1:3]))
    return None


def _seg_dist(p, a, b):
    dx, dy = b[0] - a[0], b[1] - a[1]
    L2 = dx * dx + dy * dy
    t = 0 if L2 == 0 else max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2))
    return math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy)


def _cross(l1, l2):
    """Crosshair: two short strokes, square to each other, crossing near both middles."""
    (a, b), (c, d) = l1, l2
    u, v = (b[0] - a[0], b[1] - a[1]), (d[0] - c[0], d[1] - c[1])
    lu, lv = math.hypot(*u), math.hypot(*v)
    if not lu or not lv or lu > 1.0 or lv > 1.0 or abs(u[0] * v[0] + u[1] * v[1]) > 0.1 * lu * lv:
        return False
    den = u[0] * v[1] - u[1] * v[0]
    t = ((c[0] - a[0]) * v[1] - (c[1] - a[1]) * v[0]) / den
    s = ((c[0] - a[0]) * u[1] - (c[1] - a[1]) * u[0]) / den
    return 0.3 <= t <= 0.7 and 0.3 <= s <= 0.7


def _bbox(pts):
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    return min(xs), min(ys), max(xs), max(ys)


def _near_box(a, b, d):
    return a[0] - d <= b[2] and b[0] - d <= a[2] and a[1] - d <= b[3] and b[1] - d <= a[3]


def stray_marks(view):
    """(prim index, subpath index) of leftover marks: lone short strokes and crosshairs."""
    subs = [((pi, si), _pts(sp)) for pi, p in enumerate(view["prims"]) for si, sp in enumerate(subpaths(p["segs"]))]
    subs = [(k, pts) for k, pts in subs if pts]
    box = {k: _bbox(pts) for k, pts in subs}
    lines = {}
    for pi, p in enumerate(view["prims"]):
        for si, sp in enumerate(subpaths(p["segs"])):
            ln = _line(sp)
            if ln and math.dist(*ln) <= 1.0:
                lines[(pi, si)] = ln
    bad = set()
    keys = sorted(lines, key=lambda k: box[k][0])
    for i, k1 in enumerate(keys):  # crosshairs: pairs of short strokes, sweep on x
        for k2 in keys[i + 1:]:
            if box[k2][0] > box[k1][2]:
                break
            if _near_box(box[k1], box[k2], 0) and _cross(lines[k1], lines[k2]):
                bad |= {k1, k2}
    loops = [box[k] for k, pts in subs if math.dist(pts[0], pts[-1]) < TOUCH and len(pts) > 3
             and max(box[k][2] - box[k][0], box[k][3] - box[k][1]) < 1.0]
    for k, ln in lines.items():  # center marks: a stroke through the middle of a small hole, poking out of it
        for b in loops:
            c = ((b[0] + b[2]) / 2, (b[1] + b[3]) / 2)
            if _seg_dist(c, *ln) < TOUCH and math.dist(*ln) > 1.05 * max(b[2] - b[0], b[3] - b[1]):
                bad.add(k)
                break
    for k, ln in lines.items():  # lone short strokes: no other line comes within TOUCH of them
        if k in bad or math.dist(*ln) >= STRAY:
            continue
        lone = True
        for k2, pts in subs:
            if k2 == k or k2 in bad or not _near_box(box[k], box[k2], TOUCH):
                continue
            if any(_seg_dist(q, *ln) < TOUCH for q in pts) or any(
                    min(_seg_dist(ln[0], a, b), _seg_dist(ln[1], a, b)) < TOUCH for a, b in zip(pts, pts[1:])):
                lone = False
                break
        if lone:
            bad.add(k)
    return bad


def clean_view(view):
    """Drop stray marks until none are left (dropping one can leave a neighbour lone)."""
    total = 0
    while True:
        view, n = _clean_once(view)
        total += n
        if not n:
            return view, total


def _clean_once(view):
    bad = stray_marks(view)
    for pi, p in enumerate(view["prims"]):  # crumbs: pieces too small to print (left when a ring is cut)
        for si, sp in enumerate(subpaths(p["segs"])):
            b = _bbox(_pts(sp)) if _pts(sp) else None
            if b and max(b[2] - b[0], b[3] - b[1]) < 0.02:
                bad.add((pi, si))
    prims = []
    for pi, p in enumerate(view["prims"]):
        segs = [s for si, sp in enumerate(subpaths(p["segs"])) if (pi, si) not in bad for s in sp]
        if segs:
            prims.append({**p, "segs": segs})
    return {**view, "prims": prims}, len(bad)
