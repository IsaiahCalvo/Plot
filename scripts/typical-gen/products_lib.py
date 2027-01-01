"""Vector helpers for extract-products.py: lift paths from a PDF view, drop dimension lines, scale to inches."""
import json
import re

import pymupdf

NUM_IN = re.compile(r"(\d+(?:\.\d+)?)\s*(?:in\b|in\.|\"|”|″)")


def union(a, b):
    """Box union that keeps zero-height or zero-width boxes (PyMuPDF skips empty ones)."""
    return pymupdf.Rect(min(a.x0, b.x0), min(a.y0, b.y0), max(a.x1, b.x1), max(a.y1, b.y1))


def _touches(a, b):
    """Box overlap that also works for zero-width or zero-height boxes (straight lines)."""
    return b.x0 <= a.x1 and b.x1 >= a.x0 and b.y0 <= a.y1 and b.y1 >= a.y0


def _clip_item(it, r):
    """Cut a line to the box (Liang-Barsky); keep a curve only when its midpoint is inside."""
    if it[0] != "l":
        return it if r.contains((it[1] + it[-1]) / 2) else None
    a, b = it[1], it[2]
    dx, dy = b.x - a.x, b.y - a.y
    t0, t1 = 0.0, 1.0
    for p, q in ((-dx, a.x - r.x0), (dx, r.x1 - a.x), (-dy, a.y - r.y0), (dy, r.y1 - a.y)):
        if p == 0:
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
    if t0 > 0 and t1 < 1:
        return None  # crosses the whole view: an extension line passing through
    pa = pymupdf.Point(a.x + t0 * dx, a.y + t0 * dy)
    pb = pymupdf.Point(a.x + t1 * dx, a.y + t1 * dy)
    return ("l", pa, pb) if abs(pb - pa) > 0.05 else None


def _bright(c):
    return c is not None and min(c) > 0.9


def view_paths(page, clip, item_clip=False):
    """Drawings inside a clip given in displayed-page points, mapped to displayed coordinates.

    item_clip: keep the pieces of any path whose midpoint falls in the clip (for
    drawings where body, dimension lines and outlined label text share one path).
    """
    rot = page.rotation_matrix
    c = pymupdf.Rect(clip) * page.derotation_matrix
    c.normalize()
    shown = pymupdf.Rect(clip)
    out = []
    scissors = {}  # clip level -> scissor rect (unrotated); art clipped away is not shown, so skip it
    for d in page.get_drawings(extended=True):
        lvl = d.get("level", 0)
        if d["type"] in ("clip", "group"):
            for k in [k for k in scissors if k >= lvl]:
                del scissors[k]
            if d["type"] == "clip" and d.get("scissor") is not None:
                scissors[lvl] = pymupdf.Rect(d["scissor"])
            continue
        vis = None
        for k, s in scissors.items():
            if k < lvl:
                vis = pymupdf.Rect(s) if vis is None else vis & s
        r = pymupdf.Rect(d["rect"])
        if vis is not None and not _touches(vis, r):
            continue
        if r.is_empty and r.width == 0 and r.height == 0:
            continue
        if not (_touches(c, r) if item_clip else c.contains(r)):
            continue
        stroke, fill = d.get("color"), d.get("fill")
        if d["type"] == "f" and (fill is None or _bright(fill)):
            continue  # background or highlight fill
        if d["type"] in ("s", "fs") and _bright(stroke) and (fill is None or _bright(fill)):
            continue  # white line work over a dark fill
        items = []
        for it in d["items"]:
            if it[0] == "re":
                q = it[1]
                pts = [pymupdf.Point(q.x0, q.y0), pymupdf.Point(q.x1, q.y0), pymupdf.Point(q.x1, q.y1), pymupdf.Point(q.x0, q.y1)]
                pts = [p * rot for p in pts]
                items += [("l", pts[i], pts[(i + 1) % 4]) for i in range(4)]
            elif it[0] == "qu":
                q = it[1]
                pts = [q.ul * rot, q.ur * rot, q.lr * rot, q.ll * rot]
                items += [("l", pts[i], pts[(i + 1) % 4]) for i in range(4)]
            elif it[0] == "l":
                items.append(("l", it[1] * rot, it[2] * rot))
            elif it[0] == "c":
                items.append(("c", it[1] * rot, it[2] * rot, it[3] * rot, it[4] * rot))
        if vis is not None:  # drop the pieces the clip path hides
            vshown = (vis * rot) & shown if item_clip else vis * rot
            items = [it for it in items if vshown.contains((it[1] + it[-1]) / 2)]
        if item_clip:
            items = [_clip_item(it, shown) for it in items]
            items = [it for it in items if it is not None]
        if not items:
            continue
        bb = pymupdf.Rect(items[0][1], items[0][1])
        for it in items:
            for p in it[1:]:
                bb.include_point(p)
        out.append({"items": items, "rect": bb, "width": d.get("width") or 0.0, "curvy": any(i[0] == "c" for i in items)})
    return out


def components(paths, tol=1.2):
    """Group paths whose boxes touch (within tol pt) into connected parts."""
    n = len(paths)
    parent = list(range(n))

    def find(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    boxes = [pymupdf.Rect(p["rect"]) + (-tol, -tol, tol, tol) for p in paths]
    order = sorted(range(n), key=lambda i: boxes[i].x0)
    for a_i, a in enumerate(order):
        ba = boxes[a]
        for b in order[a_i + 1:]:
            bb = boxes[b]
            if bb.x0 > ba.x1:
                break
            if bb.y0 <= ba.y1 and bb.y1 >= ba.y0:
                parent[find(a)] = find(b)
    groups = {}
    for i in range(n):
        groups.setdefault(find(i), []).append(paths[i])
    comps = []
    for g in groups.values():
        r = pymupdf.Rect(g[0]["rect"])
        for p in g:
            r = union(r, p["rect"])
        comps.append({"paths": g, "rect": r, "curvy": any(p["curvy"] for p in g)})
    return comps


def is_dimension(comp):
    """A dimension or extension line: straight lines only, long and thin."""
    if comp["curvy"]:
        return False
    w, h = comp["rect"].width, comp["rect"].height
    lo, hi = min(w, h), max(w, h)
    return (lo <= 9 and hi >= 3 * max(lo, 1) and hi >= 12) or lo < 0.8


def label_scale(page, dims):
    """Inches per point from dimension lines and their 'X.XXin' labels."""
    spans = []
    for b in page.get_text("dict")["blocks"]:
        for ln in b.get("lines", []):
            for s in ln["spans"]:
                m = NUM_IN.search(s["text"])
                if m:
                    spans.append((pymupdf.Rect(s["bbox"]) * page.rotation_matrix, float(m.group(1))))
    ks = []
    for d in dims:
        r = d["rect"]
        hi = max(r.width, r.height)
        if hi < 15:
            continue
        near = [(abs((sr.tl + sr.br) / 2 - (r.tl + r.br) / 2), v) for sr, v in spans if (r + (-16, -16, 16, 16)).intersects(sr)]
        if near:
            v = min(near)[1]
            if v > 0:
                ks.append(v / hi)
    return ks


def propose(pdf, pageno):
    """Print view clips for a page: parts below a 'Dimensions' heading, split by wide gaps."""
    page = pymupdf.open(pdf)[pageno - 1]
    region = pymupdf.Rect(page.rect)
    heads = []
    for b in page.get_text("dict")["blocks"]:
        for ln in b.get("lines", []):
            for s in ln["spans"]:
                if s["size"] >= 11 and s["text"].strip():
                    heads.append((s["bbox"][1], s["bbox"][3], s["text"].strip()))
    heads.sort()
    for i, (y0, y1, t) in enumerate(heads):
        if t.lower().startswith(("dimension", "product dimension")):
            region.y0 = y1
            region.y1 = heads[i + 1][0] if i + 1 < len(heads) else page.rect.y1 - 30
    comps = components(view_paths(page, region))
    comps = [c for c in comps if c["rect"].width * c["rect"].height < 0.5 * region.width * region.height]
    comps.sort(key=lambda c: c["rect"].x0)
    groups = []
    for c in comps:
        if groups and c["rect"].x0 < groups[-1].x1 + 25:
            groups[-1] = union(groups[-1], c["rect"])
        else:
            groups.append(pymupdf.Rect(c["rect"]))
    names = ["front", "side", "top", "back", "view5", "view6"]
    groups = [g for g in groups if g.width > 15 or g.height > 15]
    out = {names[i]: [round(g.x0 - 3, 1), round(g.y0 - 3, 1), round(g.x1 + 3, 1), round(g.y1 + 3, 1)] for i, g in enumerate(groups[:6])}
    print(json.dumps(out))
