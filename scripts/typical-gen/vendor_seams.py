"""Seams between abutting pictures (extract-vendor.py).

Visio masters often build one face from two or more EMF pictures laid edge to edge.
Each picture's own outline then runs along the joint, which the maker's drawing does
not show. Line pieces lying on such a joint are cut out."""


def seams(boxes, tol):
    """Joints between axis-aligned boxes (x0, y0, x1, y1): ('x', x, lo, hi) or ('y', y, lo, hi)."""
    out = []
    for i, a in enumerate(boxes):
        for b in boxes[i + 1:]:
            for (p, q) in ((a, b), (b, a)):
                lo, hi = max(p[1], q[1]), min(p[3], q[3])
                if abs(p[2] - q[0]) < tol and hi - lo > tol:
                    out.append(("x", (p[2] + q[0]) / 2, lo, hi))
                lo, hi = max(p[0], q[0]), min(p[2], q[2])
                if abs(p[3] - q[1]) < tol and hi - lo > tol:
                    out.append(("y", (p[3] + q[1]) / 2, lo, hi))
    return out


def _on(pt, s, tol):
    axis, v, lo, hi = s
    a, b = (pt[0], pt[1]) if axis == "x" else (pt[1], pt[0])
    return abs(a - v) < tol and lo - tol <= b <= hi + tol


def cut(lines, joints, tol):
    """Polylines with every segment that lies along a joint removed."""
    if not joints:
        return lines
    out = []
    for ln in lines:
        run = [ln[0]]
        for p, q in zip(ln, ln[1:]):
            if any(_on(p, s, tol) and _on(q, s, tol) for s in joints):
                if len(run) > 1:
                    out.append(run)
                run = [q]
            else:
                run.append(q)
        if len(run) > 1:
            out.append(run)
    return out
