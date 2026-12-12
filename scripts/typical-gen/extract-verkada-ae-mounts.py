"""Lift Verkada's A&E mount drawings into src/document/typical-gen/symbols/verkada-ae-mount-art.ts.

    python3 scripts/typical-gen/extract-verkada-ae-mounts.py <folder>

<folder> holds the mechanical drawing PDFs from Verkada's A&E download
"Cameras_Accessories_AutoCad.zip" (verkada.com, read 2026-10-02), renamed pend-1.pdf,
upend-1.pdf, rec-2.pdf, sjbox-1.pdf, cjbox-1.pdf, corner-1.pdf, mrec-1.pdf, mpend-1.pdf,
mjbox-1.pdf, lbrac-1.pdf, angle-1.pdf, clip-1.pdf. Most are SolidWorks vector line
work at the scale their title prints (1:1, 1:2, 1:4), so a point is scale/72 in, and
only the heavy outline stroke (0.709 pt) is kept: dimension lines are gray and leaders
0.51 pt. The 2023 sheets (MPEND-1, MJBOX-1) draw everything at one 0.283 pt stroke and
print shrunk to fit A3, so they are fitted to a published size, clipped tight to the
view, and their short hatch strokes are dropped by size.

Each view is turned to Plot's camera-art convention (camera-shapes.ts):
- caps (pend, upend, mpend): drawn on their side; turned so the male 1.5 in NPT neck is
  on top at (0, 0), `camera` at the bottom center.
- recessed (rec, mrec): drawn as mounted; y = 0 on the ceiling face (the trim's top),
  the can above, `camera` under the trim. MREC-1's sheet draws the CM42 dome under the
  trim; it is left out, since Plot draws the camera itself.
- boxes (sjbox, cjbox, mjbox) and corner: side views with the wall at x = 0 on the right,
  reaching left; `face` (boxes) or `arm` (corner) at the free face's middle.
- lbrac: side view, wall flange at x = 0 on the right; `arm` at the plate's free end,
  `camera` under the middle of the plate it hangs from.
- angle: side view turned so its base (the mounting face) is the wall at x = 0 on the
  right; `face` at the middle of the sloped face the camera sits on.
- clip: the tile clip closed, bottom center at (0, 0).
Isaiah approved using manufacturer drawings in EDC's internal shop drawings.
"""
import json
import sys
from pathlib import Path

import pymupdf

sys.path.insert(0, str(Path(__file__).resolve().parent))
from products_vector import clean_view, place  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "src/document/typical-gen/symbols/verkada-ae-mount-art.ts"
MM = 1 / 25.4

# name: (file, clip in page points, drawing scale, turn, extra place() options)
FITTED = {"minWidth": 0.28, "minPart": 0.15}
VIEWS = {
    "pend": ("pend-1.pdf", (170, 205, 236, 436), 2, "neckRightToTop", {}),
    "upend": ("upend-1.pdf", (174, 165, 280, 418), 2, "neckRightToTop", {}),
    "rec": ("rec-2.pdf", (258, 44, 566, 188), 2, "ceiling", {}),
    "sjbox": ("sjbox-1.pdf", (545, 130, 670, 500), 1, "wallRight", {}),
    "cjbox": ("cjbox-1.pdf", (840, 130, 980, 583), 1, "wallRight", {}),
    "corner": ("corner-1.pdf", (112, 392, 262, 540), 4, "wallLeftToRight", {}),
    # MREC-1 side view, 1:2; the camera dome under the trim (y > 226 pt) stays out.
    "mrec": ("mrec-1.pdf", (165, 45, 392, 230), 2, "ceiling", {"exclude": {"mrec": [(165, 226, 392, 270)]}, "excludeMid": True}),
    # MPEND-1 section, Ø 125 mm (front view's dimension).
    "mpend": ("mpend-1.pdf", (266, 293, 331, 534), None, "neckRightToTop", {**FITTED, "fit": {"mpend": ["h", 125 * MM]}, "exclude": {"mpend": [(322, 290, 332, 345), (316, 335, 332, 366)]}, "excludeMid": True}),
    # MJBOX-1 plastic cover, side view: 128 mm tall, 8 mm deep.
    "mjbox": ("mjbox-1.pdf", (996, 292, 1026, 543), None, "wallRight", {**FITTED, "minPart": 0.1, "fit": {"mjbox": ["h", 128 * MM]}}),
    "lbrac": ("lbrac-1.pdf", (440, 200, 725, 395), 2, "bracketWallRight", {}),
    "angle": ("angle-1.pdf", (175, 205, 410, 332), 2, "baseToRight", {}),
    "clip": ("clip-1.pdf", (180, 190, 310, 240), 1, "bottomCenter", {}),
}
TRIM = {"rec": 0.56, "mrec": 0.47}  # in: the trim plate, top to bottom, as each sheet draws it
# Verkada's logo mark, in the turned view's inches: subpaths wholly inside are dropped.
LOGO = {"rec": [(-0.4, 0.05, 0.4, 0.5)], "mrec": [(-0.3, 0.15, 0.3, 0.47)]}
LBRAC_PLATE = 0.36  # the plate's underside, as a share of the side view's height (drawing: 273 of 208-389 pt)


def drop_logo(art, boxes):
    from products_vector import subpaths, _pts
    for p in art["prims"]:
        keep = []
        for sp in subpaths(p["segs"]):
            pts = _pts(sp)
            if pts and any(all(b[0] <= x <= b[2] and b[1] <= y <= b[3] for x, y in pts) for b in boxes):
                continue
            keep += sp
        p["segs"] = keep
    return art


def turn(view, how, name):
    """View inches (origin top left, y down) to Plot's mount convention, with anchors."""
    w, h = view["size"]
    if how == "neckRightToTop":  # rotate a quarter turn: the right edge (neck) goes on top
        f, anchors = (lambda x, y: (y - h / 2, w - x)), {"neck": [0, 0], "camera": [0, w]}
    elif how == "ceiling":
        trim = TRIM[name]
        f, anchors = (lambda x, y: (x - w / 2, y - (h - trim))), {"camera": [0, trim]}
    elif how == "wallRight":
        f, anchors = (lambda x, y: (x - w, y - h / 2)), {"face": [-w, 0]}
    elif how == "bracketWallRight":
        under = h * LBRAC_PLATE - h / 2
        f, anchors = (lambda x, y: (x - w, y - h / 2)), {"arm": [-w, under], "camera": [-w * 0.55, under]}
    elif how == "baseToRight":  # the base (bottom edge) becomes the wall; the tall side goes up
        f, anchors = (lambda x, y: (y - h, x - w / 2)), {"face": [-h * 0.52, w * 0.07]}
    elif how == "bottomCenter":
        f, anchors = (lambda x, y: (x - w / 2, y - h)), {}
    else:  # wallLeftToRight: mirror so the wall flange is on the right
        f, anchors = (lambda x, y: (-x, y - h / 2)), {"arm": [-w, 0]}
    prims = []
    for p in view["prims"]:
        segs = []
        for s in p["segs"]:
            pts = [f(s[i], s[i + 1]) for i in range(1, len(s) - 1, 2)]
            segs.append([s[0], *(round(v, 4) for q in pts for v in q)])
        prims.append({**p, "segs": segs})
    size = [round(h, 3), round(w, 3)] if how in ("neckRightToTop", "baseToRight") else [round(w, 3), round(h, 3)]
    return {"prims": prims, "anchors": {k: [round(v, 4) for v in a] for k, a in anchors.items()}, "size": size}


def main():
    src = Path(sys.argv[1])
    out = {}
    for name, (file, clip, scale, how, extra) in VIEWS.items():
        page = pymupdf.open(src / file)[0]
        entry = {"id": name, "minWidth": 0.7, "minPart": 0.05, "itemClip": True, **extra}
        if scale:
            entry["scale"] = scale / 72
        view, k, scaled, nd, _ = place(page, clip, [], entry, name)
        view, nstray = clean_view(view)
        out[name] = drop_logo(turn(view, how, name), LOGO.get(name, []))
        print(f"{name}: {view['size']} in, {scaled}, {nd} dims, {nstray} stray dropped")
    OUT.write_text(
        "/* Generated by scripts/typical-gen/extract-verkada-ae-mounts.py from Verkada's A&E mount drawings. Real inches. Do not edit. */\n"
        'import type { MountArt } from "./verkada-mount-art.ts";\n\n'
        f"export const VERKADA_AE_MOUNT_ART: Record<{' | '.join(json.dumps(n) for n in VIEWS)}, MountArt> = "
        + json.dumps(out, separators=(",", ":")) + ";\n")
    print(f"wrote {OUT.relative_to(ROOT)} ({OUT.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
