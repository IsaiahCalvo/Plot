"""Rock Center mount art fitted to Schneider's own pictures (SE-011 p97 and p98).

    python3 scripts/typical-gen/camera_art_rc.py --splice

Three mounts whose crisp art did not keep his outline (audit/cameras-rc-col-reaudit-3.md):
- RC P3, AXIS TQ5001-E wall mount (p97 image xref 2130, 118 x 196 px): no Axis vector view
  in his pose, so his picture is traced to clean line work (camera_art_rc_strokes.py), back
  plate, its inner rectangle, the arm's inner lines and the step at the elbow.
- RC Q1, AXIS TP3201 (p98 xref 2163, 132 x 90 px) and RC P4, AXIS TQ3201-E (p97 xref 2133,
  111 x 69 px): Axis's own line work (extract-camera-art.py) set on his picture's ink box,
  then MIRRORED, because he placed both pictures flipped left to right (the image matrix
  has a negative x scale), and the scene turns the art without flipping it. Q1's trim ring
  and the band under it are his, traced: Axis's ring sits lower and wider than his picture.
- RC N2, N3, P1, P2, P3, P5, AXIS P3265-LV dome (one 75 x 53 px picture on p95, p96, p97 and
  p99, always mirrored): Axis's front view tapers and has no trim bands where his drum is
  straight with a heavy band and two feet (audit/cameras-final.md R1 to R3), so it is traced.
- RC P3, AXIS TQ3101-E pendant kit (p97 xref 2132, 200 x 74 px, drawn upside down): Axis's
  top is flat with a step where his shoulder slopes up to the arm's socket, so it is traced.

Every asset carries a zero-width frame prim at his picture's ink box (the pixels under 235,
as scene_lift_pdf.ink_box reads them), so placeArt maps his pixels onto his box one to one.
Stored like extract-camera-art.py: mounting face on top, inches, origin mid top edge.
--splice adds or replaces these entries in camera-art.ts (extract-camera-art.py also adds
them when it rebuilds the file).
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from camera_art_rc_strokes import P3265LV, TQ3101E, TQ5001E, TP3201_LOWER  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
ART_TS = ROOT / "src/document/typical-gen/symbols/camera-art.ts"

# id: (base Axis art or None, ink box (x0, y0, x1, y1) in his pixels, mirror, cut row, traced strokes, inches per px, note)
RC = {
    "axisTQ5001Erc": (None, (1, 2, 117, 195), False, None, TQ5001E, 6.5 / 115,
                      "AXIS TQ5001-E wall mount as Schneider pictures it (SE-011 p97, Camera Type P3), traced to line work: back plate on top (wall side), arm down"),
    "axisTP3201rc": ("axisTP3201", (0, 1, 132, 89), True, 51.0, TP3201_LOWER, None,
                     "AXIS TP3201 recessed mount on Schneider's picture (SE-011 p98, Camera Type Q1): Axis's clips and can, mirrored as he placed it; trim ring traced from his picture"),
    "axisTQ3201Erc": ("axisTQ3201E", (1, 1, 110, 68), True, None, [], None,
                      "AXIS TQ3201-E recessed mount on Schneider's picture (SE-011 p97, Camera Type P4): Axis's line work mirrored as he placed it"),
    "axisP3265LVrc": (None, (0, 0, 73, 51), True, None, P3265LV, 5.86 / 73,
                      "AXIS P3265-LV dome as Schneider pictures it (SE-011 N2, N3, P1, P2, P3, P5), traced to line work: straight drum, base band, trim bands and feet, pale dome"),
    "axisTQ3101Erc": (None, (2, 3, 197, 74), False, None, TQ3101E, 12.87 / 195,
                      "AXIS TQ3101-E pendant kit as Schneider pictures it (SE-011 p97, Camera Type P3), traced to line work: socket on top, sloped shoulder, drum, brim"),
}


def _pts(segs):
    return [(s[i], s[i + 1]) for s in segs for i in range(1, len(s) - 1, 2)]


def _clip(segs, cut):
    """Keep what lies above row `cut`: lines are clipped at it, curves below or across it dropped."""
    out, cur, pen = [], None, None
    for s in segs:
        if s[0] == "M":
            cur = (s[1], s[2])
            pen = None
            continue
        if s[0] == "Z":
            continue
        end = (s[-2], s[-1])
        a, b = cur, end
        cur = end
        if s[0] == "C":
            if max(s[2], s[4], s[6], a[1]) > cut:
                pen = None
                continue
            if pen != a:
                out.append(["M", *a])
            out.append(list(s))
            pen = end
            continue
        if a[1] > cut and b[1] > cut:
            pen = None
            continue
        if a[1] > cut or b[1] > cut:
            t = (cut - a[1]) / (b[1] - a[1])
            m = (a[0] + t * (b[0] - a[0]), cut)
            a, b = (a, m) if b[1] > cut else (m, b)
        if pen != a:
            out.append(["M", *a])
        out.append(["L", *b])
        pen = b
    return out


def build(sid, art):
    """The asset `sid`, from `art` (the Axis assets by id)."""
    base, (x0, y0, x1, y1), mirror, cut, strokes, k, note = RC[sid]
    prims = []  # in his pixels
    kx = ky = k
    if base:
        b = art[base]
        ps = [p for prim in b["prims"] for p in _pts(prim["segs"])]
        bx0, bx1 = min(p[0] for p in ps), max(p[0] for p in ps)
        by0, by1 = min(p[1] for p in ps), max(p[1] for p in ps)
        kx, ky = (bx1 - bx0) / (x1 - x0), (by1 - by0) / (y1 - y0)
        f = lambda x, y: (x0 + (x - bx0) / kx, y0 + (y - by0) / ky)
        for prim in b["prims"]:
            segs = [s if s[0] == "Z" else [s[0], *[v for i in range(1, len(s) - 1, 2) for v in f(s[i], s[i + 1])]] for s in prim["segs"]]
            if cut is not None:
                segs = _clip(segs, cut)
            if segs:
                prims.append({"t": "path", "segs": segs, "w": prim["w"], **({"fill": prim["fill"]} if prim.get("fill") else {})})
    for w, segs, *more in strokes:  # (width, segs[, fill[, stroke colour]])
        fill, stroke = (more + [None, None])[:2]
        prims.append({"t": "path", "segs": [list(s) for s in segs], "w": w, **({"fill": fill} if fill else {}), **({"stroke": stroke} if stroke else {})})
    prims.append({"t": "path", "segs": [["M", x0, y0], ["M", x1, y0], ["M", x1, y1], ["M", x0, y1]], "w": 0})  # his ink box, all four corners (the box is turned)
    cx = (x0 + x1) / 2
    tx = (lambda x: (cx - x) * kx) if mirror else (lambda x: (x - cx) * kx)
    for prim in prims:
        prim["segs"] = [s if s[0] == "Z" else [s[0], *[round(v, 4) for i in range(1, len(s) - 1, 2) for v in (tx(s[i]), (s[i + 1] - y0) * ky)]] for s in prim["segs"]]
    anc = {"min": [round(-(x1 - x0) / 2 * kx, 4), 0.0], "max": [round((x1 - x0) / 2 * kx, 4), round((y1 - y0) * ky, 4)]}
    return {"source": f"Fitted to Schneider's picture: {note}", "anchors": anc, "prims": prims}


def splice():
    src = ART_TS.read_text()
    i = src.index("= {") + 2
    j = src.rindex("}") + 1
    art = json.loads(src[i:j])
    for sid in RC:
        art[sid] = build(sid, art)
    ART_TS.write_text(src[:i] + json.dumps(art, separators=(",", ":")) + src[j:])
    print(f"spliced {', '.join(RC)} into {ART_TS.relative_to(ROOT)}")


if __name__ == "__main__" and "--splice" in sys.argv:
    splice()
