"""Clean-up passes over a finished stencil view (extract-products.py): doubled strokes, small gaps."""
import math

import numpy as np
from scipy.spatial import cKDTree

from products_vector import subpaths


def sample(sp, step=0.02):
    """Points along a subpath (segments as in Plot views), about `step` inches apart."""
    out, cur, start = [], None, None
    for s in sp:
        if s[0] == "M":
            cur = start = (s[1], s[2])
            out.append(cur)
            continue
        if s[0] == "Z":
            nxt, ctrl = start, None
        elif s[0] == "L":
            nxt, ctrl = (s[1], s[2]), None
        else:
            nxt, ctrl = (s[5], s[6]), s[1:5]
        if ctrl is None:
            n = max(1, int(math.dist(cur, nxt) / step))
            out += [(cur[0] + (nxt[0] - cur[0]) * i / n, cur[1] + (nxt[1] - cur[1]) * i / n) for i in range(1, n + 1)]
        else:
            L = math.dist(cur, ctrl[:2]) + math.dist(ctrl[:2], ctrl[2:]) + math.dist(ctrl[2:], nxt)
            n = max(2, int(L / step))
            for i in range(1, n + 1):
                t = i / n
                u = 1 - t
                out.append((u**3 * cur[0] + 3 * u * u * t * ctrl[0] + 3 * u * t * t * ctrl[2] + t**3 * nxt[0],
                            u**3 * cur[1] + 3 * u * u * t * ctrl[1] + 3 * u * t * t * ctrl[3] + t**3 * nxt[1]))
        cur = nxt
    return out


def _split(sp, size):
    """A subpath as runs of about `size` inches (each its own subpath)."""
    cur = start = tuple(sp[0][1:3])
    acc, out, runs = 0.0, [list(sp[0])], []
    for g in sp[1:]:
        end = start if g[0] == "Z" else tuple(g[-2:])
        acc += math.dist(cur, end)
        out.append(["L", *start] if g[0] == "Z" else list(g))
        cur = end
        if acc >= size:
            runs.append(out)
            out, acc = [["M", *cur]], 0.0
    if len(out) > 1:
        runs.append(out)
    return runs


def merge_doubles(view, dist=0.02, share=0.9, min_len=0.0, chunk=0.0):
    """Drop a subpath that runs on top of other line work (within `dist` in along `share` of its
    length): a thick line drawn as two close strokes, or a seam drawn twice, prints once.
    Shortest first, so the longer stroke of a pair is the one kept."""
    subs, keep = [], []  # keep: short detail (digits, small holes), never dropped
    for pi, p in enumerate(view["prims"]):
        for sp in subpaths(p["segs"]):
            short = len(sample(sp)) * 0.02 < min_len
            # long strokes are split so a ribbon (both edges of a thick line in one outline) can lose one edge
            for run in ([sp] if short or not chunk else _split(sp, chunk)):
                subs.append((pi, run))
                keep.append(short)
    if len(subs) < 2:
        return view, 0
    pts = [np.array(sample(sp)) for _, sp in subs]
    owner = np.concatenate([np.full(len(p), i) for i, p in enumerate(pts)])
    tree = cKDTree(np.concatenate(pts))
    alive = [True] * len(subs)
    for i in sorted(range(len(subs)), key=lambda i: len(pts[i])):
        if keep[i]:
            continue
        hits = tree.query_ball_point(pts[i], dist)
        near = sum(1 for h in hits if any(owner[j] != i and alive[owner[j]] for j in h))
        if near >= share * len(pts[i]):
            alive[i] = False
    prims = []
    for pi, p in enumerate(view["prims"]):
        segs = [s for i, (pj, sp) in enumerate(subs) if pj == pi and alive[i] for s in sp]
        if segs:
            prims.append({**p, "segs": segs})
    return {**view, "prims": prims}, alive.count(False)


def close_gaps(view, maxgap=0.2, touch=0.012):
    """Join free line ends that face each other across a small gap (a piece cut away with the
    extension line it shared) with a straight heavy stroke, so outlines stay closed."""
    subs = [(pi, sp) for pi, p in enumerate(view["prims"]) for sp in subpaths(p["segs"])]
    if len(subs) < 2:
        return view, 0
    pts = [np.array(sample(sp, 0.01)) for _, sp in subs]
    owner = np.concatenate([np.full(len(p), i) for i, p in enumerate(pts)])
    tree = cKDTree(np.concatenate(pts))
    free = []
    for i, p in enumerate(pts):
        if len(p) < 2 or math.dist(p[0], p[-1]) < touch:
            continue
        for e in (p[0], p[-1]):
            if not [j for j in tree.query_ball_point(e, touch) if owner[j] != i]:
                free.append((i, tuple(float(v) for v in e)))
    used, add = set(), []
    pairs = sorted((math.dist(a[1], b[1]), x, y) for x, a in enumerate(free) for y, b in enumerate(free)
                   if x < y and a[0] != b[0])
    for d, x, y in pairs:
        if d > maxgap or x in used or y in used:
            continue
        used |= {x, y}
        add += [["M", *(round(v, 4) for v in free[x][1])], ["L", *(round(v, 4) for v in free[y][1])]]
    if add:
        heavy = max(range(len(view["prims"])), key=lambda k: view["prims"][k]["w"])
        prims = [dict(p) for p in view["prims"]]
        prims[heavy] = {**prims[heavy], "segs": prims[heavy]["segs"] + add}
        view = {**view, "prims": prims}
    return view, len(add) // 2


def drop_inside(view, boxes):
    """Drop every subpath lying wholly inside one of the boxes (view inches): a maker's logo, a label."""
    def inside(sp, b):
        return all(b[0] <= x <= b[2] and b[1] <= y <= b[3] for x, y in sample(sp, 0.05))

    prims, n = [], 0
    for p in view["prims"]:
        segs = []
        for sp in subpaths(p["segs"]):
            if any(inside(sp, b) for b in boxes):
                n += 1
            else:
                segs += sp
        if segs:
            prims.append({**p, "segs": segs})
    return {**view, "prims": prims}, n
