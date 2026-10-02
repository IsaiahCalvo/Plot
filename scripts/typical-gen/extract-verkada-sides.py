"""Lift Verkada's side-view camera drawings into src/document/typical-gen/symbols/verkada-side-art.ts.

    python3 scripts/typical-gen/extract-verkada-sides.py <cy53-side.svg>

- cy53: the CY53-E / CY63-E dual-sensor side view, Verkada's own vector SVG (the
  "Linework" group; the "Dims" group of dimension lines and labels is skipped).
  Verkada draws the outline at 2 px and the detail at 0.5 px; that 4:1 ratio is kept.
  Thin strokes that only repeat a heavy one are dropped.
- ch53: the CH53-E multisensor side view, traced by hand (cubic paths in the PNG's
  pixels) from Verkada's raster mechanical drawing (verkada.com product page).

Output is in inches at the drawing's own scale (10.00 in across for the CY53 from
its printed dimension), origin top center on the mounting face, y down.
Isaiah approved using manufacturer drawings in EDC's internal shop drawings.
"""
import json
import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "src/document/typical-gen/symbols/verkada-side-art.ts"
HEAVY, THIN = 0.4, 0.1  # pt, Verkada's 2 px : 0.5 px
NUM = r"-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?"


def parse_d(d):
    """SVG path data to a list of subpaths of absolute segments ("M"|"L", x, y) or ("C", 6 nums)."""
    toks = re.findall(r"[MmLlHhVvCcSsZz]|" + NUM, d)
    out, cur, i, cmd = [], None, 0, None
    x = y = sx = sy = 0.0
    lc = None  # last cubic's second control point
    while i < len(toks):
        if toks[i].isalpha():
            cmd = toks[i]
            i += 1
            if cmd in "Zz":
                if cur:
                    cur.append(("L", sx, sy))
                x, y = sx, sy
                continue
        rel, c = cmd.islower(), cmd.upper()
        if c in "ML":
            nx, ny = float(toks[i]), float(toks[i + 1])
            i += 2
            x, y = (x + nx, y + ny) if rel else (nx, ny)
            if c == "M":
                cur = [("M", x, y)]
                out.append(cur)
                sx, sy = x, y
                cmd = "l" if rel else "L"
            else:
                cur.append(("L", x, y))
            lc = None
        elif c in "HV":
            v = float(toks[i])
            i += 1
            if c == "H":
                x = x + v if rel else v
            else:
                y = y + v if rel else v
            cur.append(("L", x, y))
            lc = None
        elif c in "CS":
            n = 6 if c == "C" else 4
            v = [float(t) for t in toks[i:i + n]]
            i += n
            if rel:
                v = [v[k] + (x if k % 2 == 0 else y) for k in range(n)]
            if c == "S":
                v = ([2 * x - lc[0], 2 * y - lc[1]] if lc else [x, y]) + v
            cur.append(("C", *v))
            lc = (v[2], v[3])
            x, y = v[4], v[5]
    return out


def elements(svg):
    g = [e for e in ET.parse(svg).getroot().iter() if e.get("id") == "Linework"][0]
    for e in g:
        tag, cls = e.tag.split("}")[1], e.get("class")
        if tag == "line":
            subs = [[("M", float(e.get("x1")), float(e.get("y1"))), ("L", float(e.get("x2")), float(e.get("y2")))]]
        elif tag == "polyline":
            p = [float(v) for v in e.get("points").split()]
            subs = [[("M", p[0], p[1])] + [("L", p[k], p[k + 1]) for k in range(2, len(p), 2)]]
        else:
            subs = parse_d(e.get("d"))
        for s in subs:
            yield cls == "cls-4", s


def pts(sub):
    return [(s[-2], s[-1]) for s in sub]


def length(sub):
    p = pts(sub)
    return sum(((p[k + 1][0] - p[k][0]) ** 2 + (p[k + 1][1] - p[k][1]) ** 2) ** 0.5 for k in range(len(p) - 1))


def rdp(p, tol):
    if len(p) < 3:
        return p
    (ax, ay), (bx, by) = p[0], p[-1]
    dx, dy = bx - ax, by - ay
    n = (dx * dx + dy * dy) ** 0.5 or 1e-9
    dist = [abs(dy * (x - ax) - dx * (y - ay)) / n for x, y in p[1:-1]]
    k = max(range(len(dist)), key=dist.__getitem__)
    if dist[k] <= tol:
        return [p[0], p[-1]]
    return rdp(p[:k + 2], tol)[:-1] + rdp(p[k + 1:], tol)


def lift_cy53(svg):
    subs = [(h, s) for h, s in elements(svg) if length(s) > 0.6]
    heavy = [q for h, s in subs if h for q in pts(s)]
    near = lambda q: any(abs(q[0] - a) < 0.8 and abs(q[1] - b) < 0.8 for a, b in heavy)
    k, ox, oy = 10.0 / (766.95 - 50.4), (50.83 + 766.69) / 2, 34.43  # the 10.00 in dimension bar
    prims = {HEAVY: [], THIN: []}
    for h, s in subs:
        if not h and all(near(q) for q in pts(s)):
            continue  # a thin stroke under a heavy one
        if all(g[0] != "C" for g in s):
            p = rdp(pts(s), 0.3)
            segs = [["M", *p[0]]] + [["L", *q] for q in p[1:]]
        else:
            segs = [list(g) for g in s]
        prims[HEAVY if h else THIN] += [[g[0], *[round((v - (ox if j % 2 == 0 else oy)) * k, 4) for j, v in enumerate(g[1:])]] for g in segs]
    return [{"t": "path", "segs": prims[w], "w": w} for w in (HEAVY, THIN)]


# CH53-E side view, hand-traced over the 726 x 388 px PNG (56.7 px/in); center x 326, top y 47.
CH53 = [
    (0.4, "M65,49 L588,49 L588,67 L65,67 Z"),  # mounting plate
    (0.4, "M57,67 L595,67 C595,110 580,150 562,184.5 L90,184.5 C72,150 57,110 57,67 Z"),  # housing
    (0.4, "M124.5,184.5 L124.5,205 C125,252 155,277.5 205,277.5 L447,277.5 C497,277.5 527.5,252 527.5,205 L527.5,184.5"),  # lens dome
    (0.4, "M248,277.5 L250,281 C282,288 302,289.5 326,289.5 C350,289.5 370,288 402,281 L404,277.5"),  # lens window
    (0.1, "M250,280.5 L402,280.5"),
]


def lift_ch53():
    k = 1 / 56.7
    prims = []
    for w, d in CH53:
        segs = [[g[0], *[round((v - (326 if j % 2 == 0 else 47)) * k, 4) for j, v in enumerate(g[1:])]] for s in parse_d(d) for g in s]
        prims.append({"t": "path", "segs": segs, "w": w})
    return prims


def main():
    art = {"cy53": lift_cy53(sys.argv[1]), "ch53": lift_ch53()}
    head = "/* Generated by scripts/typical-gen/extract-verkada-sides.py from Verkada's side-view drawings. Real inches, origin top center. Do not edit. */\n"
    head += 'import type { SymbolPrim } from "./types.ts";\n\n'
    body = json.dumps(art, separators=(",", ":"))
    OUT.write_text(head + f'export const VERKADA_SIDE_ART: Record<"cy53" | "ch53", SymbolPrim[]> = {body};\n')
    print(OUT, {k: sum(len(p["segs"]) for p in v) for k, v in art.items()})


if __name__ == "__main__":
    main()
