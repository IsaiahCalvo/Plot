"""Camera art traced from Schneider's own picture where Axis publishes no vector view that matches it.

Clean geometry only (straight lines, circular arcs as cubics), read off his raster
at its pixel grid; stored in the same pose and units as extract-camera-art.py
(mounting face on top, real inches, origin at the middle of the top edge).

RC Q2 (SE-011 p98, image xref 2166, 109 x 110 px): the AXIS P3265-LVE he pictured,
base on top (wall side), weathershield standing down the middle, hood with its slot
on the left, clear dome on the right, the base cut by its conduit notch into the
tab, the left block and the right block. Axis's P3265-LVE side view has a different
base (no notch through it) and a tilted shield, so his picture is traced.
"""
import math

# His raster: the base and its blocks are drawn 2 source px wide (about 0.6 pt at his scale), the hood,
# dome and shield 1 px dark, the inner lines 1 px gray.
HEAVY, DARK, LIGHT = 0.6, 0.35, 0.22


def arc(cx, cy, r, a0, a1, n=4):
    """Circular arc (degrees, y down) as n cubic pieces: [(p0, c1, c2, p3), ...]."""
    out = []
    step = math.radians(a1 - a0) / n
    k = 4 / 3 * math.tan(step / 4)
    for i in range(n):
        t0 = math.radians(a0) + i * step
        t1 = t0 + step
        p0 = (cx + r * math.cos(t0), cy + r * math.sin(t0))
        p3 = (cx + r * math.cos(t1), cy + r * math.sin(t1))
        c1 = (p0[0] - k * r * math.sin(t0), p0[1] + k * r * math.cos(t0))
        c2 = (p3[0] + k * r * math.sin(t1), p3[1] - k * r * math.cos(t1))
        out.append((p0, c1, c2, p3))
    return out


# Each stroke: (weight, [("M", x, y), ("L", x, y), ("C", x1, y1, x2, y2, x, y), ("Z",)]) in raster pixels.
def p3265lve_wall():
    dome = [("M", *arc(55, 45, 39, 14.7, 101.1)[0][0])] + [("C", *c1, *c2, *p3) for _, c1, c2, p3 in arc(55, 45, 39, 14.7, 101.1)]
    return [
        # Base: top plate, right block, left block, the notch between them.
        (HEAVY, [("M", 12.5, 9), ("L", 12.5, 2), ("L", 107.5, 2), ("L", 107.5, 9), ("L", 73, 9), ("L", 73, 36.5), ("L", 104, 36.5), ("L", 105.5, 34.5), ("L", 105.5, 9)]),
        (HEAVY, [("M", 12.5, 9), ("L", 46, 9), ("L", 46, 24)]),
        (LIGHT, [("M", 13.5, 9), ("L", 13.5, 36.5)]),
        (HEAVY, [("M", 13.5, 36.5), ("L", 41, 36.5)]),
        (HEAVY, [("M", 47.5, 36.5), ("L", 73, 36.5)]),
        # Tab at the back of the base.
        (DARK, [("M", 12.5, 2), ("L", 1, 2), ("L", 1, 17), ("L", 3.5, 20), ("L", 6.5, 21.5), ("L", 13, 23.5)]),
        (DARK, [("M", 2, 10), ("L", 12.5, 10)]),
        (LIGHT, [("M", 3.5, 12.5), ("L", 12.5, 13.5)]),
        # Dome ledge and its ring.
        (0.45, [("M", 47.5, 40), ("L", 97, 40), ("L", 99, 38.5), ("L", 101, 37.5)]),
        (LIGHT, [("M", 93, 40), ("L", 93, 55)]),
        (LIGHT, [("M", 47.5, 51), ("L", 93, 51)]),
        # Clear dome (behind the shield).
        (DARK, dome),
        # Hood: back edge, curved face, the line across it and its slot.
        (DARK, [("M", 14.5, 36.5), ("L", 14.5, 52), ("C", 15.5, 66, 30, 85, 42.5, 93)]),
        (LIGHT, [("M", 15, 51), ("L", 24.5, 51.5)]),
        (LIGHT, [("M", 31.5, 52), ("L", 41, 52.5)]),
        (DARK, [("M", 24, 41), ("L", 32.5, 41), ("L", 32.5, 65), ("L", 31.5, 67), ("L", 30, 66), ("L", 24, 45), ("Z",)]),
        (LIGHT, [("M", 30.5, 43), ("L", 30.5, 63)]),
        # Weathershield, edge on.
        (DARK, [("M", 41, 33), ("L", 42.5, 108), ("L", 43.5, 109.5), ("L", 46, 109), ("L", 47.5, 24), ("L", 44.5, 24), ("L", 43.5, 109.5)]),
    ]


def centred(make):
    """Coordinates above are read as the pixel's index; its middle is half a pixel on."""
    def f():
        return [(w, [(s[0], *[v + 0.5 for v in s[1:]]) for s in segs]) for w, segs in make()]
    return f


TRACED = {
    "axisP3265LVEwall": (centred(p3265lve_wall), 6.14 / 110, "AXIS P3265-LVE dome with weathershield as Schneider pictures it (SE-011 p98, Camera Type Q2), traced to line work: base on top (wall side), shield out"),
}


def traced(sid):
    make, k, note = TRACED[sid]
    strokes = make()
    pts = [(s[i], s[i + 1]) for _, segs in strokes for s in segs for i in range(1, len(s) - 1, 2)]
    x0, x1 = min(p[0] for p in pts), max(p[0] for p in pts)
    y0, y1 = min(p[1] for p in pts), max(p[1] for p in pts)
    ox = (x0 + x1) / 2
    tx = lambda x, y: [round((x - ox) * k, 4), round((y - y0) * k, 4)]
    prims = []
    for w, segs in strokes:
        out = []
        for s in segs:
            if s[0] == "Z":
                out.append(["Z"])
            else:
                xy = [v for i in range(1, len(s) - 1, 2) for v in tx(s[i], s[i + 1])]
                out.append([s[0], *xy])
        prims.append({"t": "path", "segs": out, "w": w})
    anc = {"min": [round((x0 - ox) * k, 4), 0.0], "max": [round((x1 - ox) * k, 4), round((y1 - y0) * k, 4)]}
    return {"source": f"Traced from Schneider's picture: {note}", "anchors": anc, "prims": prims}
