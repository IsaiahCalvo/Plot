"""Visible line work from what an EMF draws (vendor_emf.svg_items), painter's order, with Shapely.

- A stroke shows where it lies inside its clip path.
- A solid fill shows its edge (cut to its clip), and hides the lines drawn before it under it.
- A gradient (EMF writes it as many thin bands, or wedges, each under a clip path) shows
  only the edge of the whole area it covers: runs of clipped bands are merged first.
- Fills mostly see-through (shadows, glints) neither show nor hide anything.
"""
from shapely import make_valid
from shapely.geometry import LineString, MultiLineString, Polygon
from shapely.ops import unary_union

CURVE_STEPS = 12
BANDS = 3  # a clip with this many fills under it is a gradient


def rings(segs):
    """Subpaths as point lists (curves sampled), with a closed flag."""
    out, cur, start = [], None, None
    for s in segs:
        if s[0] == "M":
            cur = start = (s[1], s[2])
            out.append([[cur], False])
        elif not out:
            continue
        elif s[0] == "Z":
            out[-1][1] = True
            if cur != start:
                out[-1][0].append(start)
            cur = start
        elif s[0] == "L":
            cur = (s[1], s[2])
            out[-1][0].append(cur)
        else:
            (x0, y0), (x1, y1, x2, y2, x3, y3) = cur, s[1:]
            for i in range(1, CURVE_STEPS + 1):
                t = i / CURVE_STEPS
                u = 1 - t
                out[-1][0].append((u**3 * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t**3 * x3,
                                   u**3 * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t**3 * y3))
            cur = (x3, y3)
    return [(pts, closed) for pts, closed in out if len(pts) > 1]


def region(segs):
    """The area a path fills (even-odd), or None."""
    geo = None
    for pts, _ in rings(segs):
        if len(pts) < 3:
            continue
        p = make_valid(Polygon(pts))
        geo = p if geo is None else geo.symmetric_difference(p)
    if geo is None or geo.is_empty or geo.area <= 0:
        return None
    return geo


def _lines(geo):
    if geo is None or geo.is_empty:
        return []
    if isinstance(geo, LineString):
        return [geo]
    if isinstance(geo, MultiLineString):
        return list(geo.geoms)
    if hasattr(geo, "geoms"):
        return [g for x in geo.geoms for g in _lines(x)]
    return []


def visible(items, clips, eps, frame=None, painted=None):
    """Polylines (point lists) that show, in the items' units. eps: tolerance in those units.

    painted: a list that collects every opaque area (except a background the size of
    `frame` = (w, h)), so the caller can draw the outer silhouette."""
    shown = []  # LineStrings so far
    areas = {}

    def clip_area(key):
        if key not in areas:
            areas[key] = region(clips.get(key, []))
        return areas[key]

    def hide(area):
        inner = area.buffer(-eps)
        if inner.is_empty:
            return
        bx = inner.bounds
        keep = []
        for ln in shown:
            b = ln.bounds
            if b[2] < bx[0] or b[0] > bx[2] or b[3] < bx[1] or b[1] > bx[3]:
                keep.append(ln)
            else:
                keep += _lines(ln.difference(inner))
        shown[:] = keep

    def paint(area):
        if area is None or area.is_empty:
            return
        hide(area)
        if painted is not None:
            b = area.bounds
            ft = 0.01 * max(frame) if frame else 0
            if not (frame and b[0] <= ft and b[1] <= ft and b[2] >= frame[0] - ft and b[3] >= frame[1] - ft):
                painted.append(area)
        shown.extend(_lines(area.boundary))

    count = {}
    for it in items:
        if it["kind"] == "fill" and it["clip"] is not None:
            count[it["clip"]] = count.get(it["clip"], 0) + 1
    run = []  # gradient clip areas waiting to be merged

    def flush():
        if run:
            paint(unary_union(run))
            run.clear()

    done = set()
    for it in items:
        k, clip = it["kind"], it["clip"]
        if k == "fill" and it.get("alpha", 1) < 0.5:
            continue
        if k == "fill" and clip is not None and count[clip] >= BANDS:
            if clip not in done and clip_area(clip) is not None:
                run.append(clip_area(clip))
                done.add(clip)
            continue
        flush()
        if k == "lines":
            shown.extend(LineString(p) for p in it["lines"] if len(p) > 1)
        elif k == "stroke":
            ls = [LineString(pts) for pts, _ in rings(it["segs"])]
            ca = clip_area(clip) if clip is not None else None
            for ln in ls:
                shown.extend(_lines(ln.intersection(ca.buffer(eps))) if ca is not None else [ln])
        elif k == "fill":
            area = region(it["segs"]) if it["segs"] else None
            ca = clip_area(clip) if clip is not None else None
            if ca is not None:
                area = ca if area is None else area.intersection(ca)
            if area is None or area.is_empty:
                continue
            if it.get("alpha", 1) < 0.95:
                continue
            paint(area)
    flush()
    return [list(ln.coords) for ln in shown if ln.length > eps]


def silhouette(areas, simplify):
    """Outer edges of everything painted, as polylines."""
    if not areas:
        return []
    u = unary_union(areas).buffer(simplify).buffer(-simplify).simplify(simplify / 2)
    polys = getattr(u, "geoms", [u])
    return [list(p.exterior.coords) for p in polys if hasattr(p, "exterior") and not p.is_empty]
