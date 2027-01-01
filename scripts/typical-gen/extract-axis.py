"""Lift Axis's camera and mount art out of Axis's public dimension drawings as vector symbols.

    python3 scripts/typical-gen/extract-axis.py <dir with the Axis PDFs>

SE-011 (SEC-O01) pastes small, blurry raster crops of Axis's drawings with a
white background. Axis publishes the same drawings as vector PDFs on each
product's support page, so this reads their exact paths with PyMuPDF
`get_drawings()` and writes them as normalized symbols (paper inches, no fill,
no background) to src/document/typical-gen/symbols/axis-symbols.ts.

Each view is placed where and as big as Schneider placed his raster on page 95
(the box below is the raster's ink bounding box, measured on the PDF), so the
camera reads at the same size; Axis's proportions are kept exactly (the aspect
ratios agree within 1 %). Sources (public, axis.com support pages):

  p3265-dim.pdf  AXIS P3265-LV Dome Camera dimension drawing, 2021-12-22, 1:4
      https://www.axis.com/dam/public/73/32/83/dimension-drawing-axis-p3265-lv-dome-camera-en-US-358420.pdf
  tp3202.pdf     AXIS TP3202 Recessed Mount dimension drawing, 2019-11-22, 1:4
      https://www.axis.com/dam/public/a1/a0/2b/axis-tp3202-recessed-mount-en-US-115851.pdf

Isaiah approved using manufacturer art in EDC's internal installer drawings.
"""
import json
import sys
from pathlib import Path

import pymupdf

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "src/document/typical-gen/symbols/axis-symbols.ts"

# id: (file, view clip on the displayed page (pt), flip upside down, Schneider ink box on SE-011 p95 (pt), origin (pt), note)
ASSETS = {
    "axisMountTP3202": (
        "tp3202.pdf", (5, 245, 195, 365), True, (168.55, 109.35, 221.06, 140.6), (194.62, 130.02),
        "AXIS TP3202 Recessed Mount, side view with the tile bracket, drawn upside down (trim at the ceiling, rod up)",
    ),
    "axisDomeP3265": (
        "p3265-dim.pdf", (50, 290, 170, 378), True, (408.47, 88.07, 449.9, 117.02), (429.75, 88.07),
        "AXIS P3265-LV Dome Camera, side view, upside down (base on the box, dome down)",
    ),
}

# Axis draws at 1:4 with 0.36 / 0.72 pt pens; scaled to Schneider's size they would be hairlines.
# Outline at Schneider's thin weight (0.25 pt), detail lines a little lighter.
WEIGHTS = {0.72: 0.25, 0.36: 0.18}


def main() -> None:
    src = Path(sys.argv[1])
    out = {}
    for sid, (name, clip, flip, box, origin, note) in ASSETS.items():
        page = pymupdf.open(src / name)[0]
        rot = page.rotation_matrix  # Axis's pages are stored rotated 270°: map paths to the page as shown
        c = pymupdf.Rect(clip) * page.derotation_matrix
        draws = [d for d in page.get_drawings() if c.contains(d["rect"])]
        bb = pymupdf.Rect()
        for d in draws:
            bb.include_rect(d["rect"] * rot)
        k = (box[2] - box[0]) / bb.width
        ink_h = bb.height * k
        if abs(ink_h - (box[3] - box[1])) > 0.04 * (box[3] - box[1]):
            raise SystemExit(f"{sid}: aspect differs from Schneider's placement ({ink_h:.2f} vs {box[3] - box[1]:.2f} pt)")
        ox, oy = origin

        def tx(p):
            q = p * rot
            x = box[0] + (q.x - bb.x0) * k
            y = box[1] + ((bb.y1 - q.y) if flip else (q.y - bb.y0)) * k
            return [round((x - ox) / 72, 5), round((y - oy) / 72, 5)]

        by_w: dict = {}
        seen = set()
        for d in draws:
            if d.get("fill") is not None and d["type"] != "s":
                raise SystemExit(f"{sid}: filled path in Axis art; this extractor expects line work only")
            w = WEIGHTS.get(round(d.get("width") or 0, 2), 0.18)
            segs = by_w.setdefault(w, [])
            last = None
            for it in d["items"]:
                if it[0] == "re":
                    r = it[1]
                    pts = [tx(pymupdf.Point(r.x0, r.y0)), tx(pymupdf.Point(r.x1, r.y0)), tx(pymupdf.Point(r.x1, r.y1)), tx(pymupdf.Point(r.x0, r.y1))]
                    segs += [["M", *pts[0]], ["L", *pts[1]], ["L", *pts[2]], ["L", *pts[3]], ["Z"]]
                    last = None
                    continue
                a = tx(it[1])
                end = tx(it[2] if it[0] == "l" else it[4])
                key = (it[0], tuple(a), tuple(end))
                if key in seen or (key[0] == "l" and ("l", tuple(end), tuple(a)) in seen):
                    last = None
                    continue
                seen.add(key)
                if last != a:
                    segs.append(["M", *a])
                if it[0] == "l":
                    segs.append(["L", *end])
                else:
                    segs.append(["C", *tx(it[2]), *tx(it[3]), *end])
                last = end
        prims = [{"t": "path", "segs": s, "w": w} for w, s in sorted(by_w.items(), reverse=True)]
        out[sid] = {"source": f"Axis {name}: {note}", "anchors": {}, "prims": prims}
        print(f"{sid}: {len(draws)} paths, scale {k:.3f}, {sum(len(p['segs']) for p in prims)} segments")
    OUT.write_text(
        "/* Generated by scripts/typical-gen/extract-axis.py from Axis's public dimension drawings. Do not edit. */\n"
        'import type { SymbolAsset } from "./types.ts";\n\n'
        f"export const AXIS_SYMBOLS: Record<string, SymbolAsset> = {json.dumps(out, separators=(',', ':'))};\n"
    )
    print(f"wrote {OUT.relative_to(ROOT)} ({OUT.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
