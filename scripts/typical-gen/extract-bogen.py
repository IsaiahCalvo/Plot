"""Lift Bogen's speaker, transformer and attenuator art out of Bogen's connectivity drawings as vector symbols.

    python3 scripts/typical-gen/extract-bogen.py <dir with Bogen's connectivity-drawings PDFs>

Bogen publishes its wiring diagrams as vector PDFs (https://www.bogen.com/connectivity-drawings,
downloaded 2026-09-30). Many speaker pictures in them are rasters; this script takes only line
work, item by item, from inside a clip, with PyMuPDF `get_drawings()`, and writes normalized
symbols (paper inches, origin at a named point, no raster, no text) to
src/document/typical-gen/symbols/bogen-symbols.ts. Isaiah approved using manufacturer drawings
in EDC's internal shop drawings (2026-10-01).

Sources (each PDF says "(c) Bogen Communications, Inc., for general reference only"):

  24V_Self-Amplified_System.pdf                       8 in cone speaker, side view (magnet, cone, flange)
  Speaker_with_Recessed_Volume_Conttrol_Assembly.pdf  T725 matching transformer: primary and secondary coils, core
  Speaker_Line_Attenuator.pdf                         attenuator knob: dial, pointer, the eleven detent marks
"""
import json
import sys
from pathlib import Path

import pymupdf

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "src/document/typical-gen/symbols/bogen-symbols.ts"

# Paper inches per real inch in the AV ceiling sections (av-view.ts): 1:16.
SECTION = 1 / 16

# id: (file, clip on the displayed page (pt), origin on the displayed page (pt), scale (paper pt per PDF pt), anchors, note)
SPEAKER_DIA = 189.1 - 150.2  # flange height in the 24 V drawing, PDF pt: an 8 in cone
ASSETS = {
    "bogenSpeakerSide": (
        "24V_Self-Amplified_System.pdf", (349, 149, 369, 192), (366.9, 169.65), 8 * SECTION * 72 / SPEAKER_DIA,
        {"magnet": (350.2, 169.65)},
        "8 in cone speaker, side view, front flange on the right; placed so the cone is 8 in across at the AV section scale (1:16)",
    ),
    "bogenSpeakerIcon": (
        "24V_Self-Amplified_System.pdf", (349, 149, 369, 192), (366.9, 169.65), 22 / SPEAKER_DIA,
        {"magnet": (350.2, 169.65)},
        "the same speaker at 22 pt across, for wiring device boxes",
    ),
    "bogenT725": (
        "Speaker_with_Recessed_Volume_Conttrol_Assembly.pdf", (318, 278, 382, 397), (340, 283.8), 0.25,
        {"primaryTop": (324.0, 283.8), "primaryBottom": (324.0, 391.8), "secondaryTop": (378.0, 283.8), "secondaryBottom": (378.0, 391.8)},
        "T725 matching transformer: primary coil (line side) left, core, secondary coil (voice coil side) right; quarter size",
    ),
    "bogenAttenuatorDial": (
        "Speaker_Line_Attenuator.pdf", (330, 296, 385, 348), (357.55, 322.55), 0.5,
        {},
        "attenuator knob with its eleven detent marks (OFF and 1-10), half size; the numbers are left out",
    ),
}

# Bogen's pens (1.2 pt outlines, 0.24 / 0.148 / 0.44 pt detail) to Schneider's weights.
def weight(w: float) -> float:
    return 0.5 if w >= 1 else 0.25


def main() -> None:
    src = Path(sys.argv[1])
    out = {}
    for sid, (name, clip, origin, k, anchors, note) in ASSETS.items():
        page = pymupdf.open(src / name)[0]
        rot = page.rotation_matrix  # some pages are stored rotated: work on the page as shown
        c = pymupdf.Rect(clip)
        ox, oy = origin

        def tx(q):
            return [round((q.x - ox) * k / 72, 5), round((q.y - oy) * k / 72, 5)]

        by_w: dict = {}
        count = 0
        for d in page.get_drawings():
            if d["type"] == "f" or d.get("dashes") not in (None, "[] 0"):
                continue  # fills only paint white behind Bogen's pictures; dashed lines are group boxes
            segs = by_w.setdefault(weight(d.get("width") or 0), [])
            last = None
            for it in d["items"]:
                if it[0] == "re":
                    r = it[1]
                    corners = [pymupdf.Point(r.x0, r.y0), pymupdf.Point(r.x1, r.y0), pymupdf.Point(r.x1, r.y1), pymupdf.Point(r.x0, r.y1)]
                    pts = [q * rot for q in corners]
                    if not all(c.contains(q) for q in pts):
                        continue
                    segs += [["M", *tx(pts[0])], ["L", *tx(pts[1])], ["L", *tx(pts[2])], ["L", *tx(pts[3])], ["Z"]]
                    last = None
                    count += 1
                    continue
                if it[0] == "qu":
                    q4 = [it[1].ul, it[1].ur, it[1].lr, it[1].ll]
                    pts = [q * rot for q in q4]
                    if not all(c.contains(q) for q in pts):
                        continue
                    segs += [["M", *tx(pts[0])], ["L", *tx(pts[1])], ["L", *tx(pts[2])], ["L", *tx(pts[3])], ["Z"]]
                    last = None
                    count += 1
                    continue
                pts = [q * rot for q in it[1:] if isinstance(q, pymupdf.Point)]
                if not pts or not all(c.contains(q) for q in pts):
                    last = None
                    continue
                a = tx(pts[0])
                if last != a:
                    segs.append(["M", *a])
                if it[0] == "l":
                    segs.append(["L", *tx(pts[1])])
                else:
                    segs.append(["C", *tx(pts[1]), *tx(pts[2]), *tx(pts[3])])
                last = tx(pts[-1])
                count += 1
        prims = [{"t": "path", "segs": s, "w": w} for w, s in sorted(by_w.items(), reverse=True) if s]
        named = {n: tx(pymupdf.Point(*p)) for n, p in anchors.items()}
        out[sid] = {"source": f"Bogen {name}: {note}", "anchors": named, "prims": prims}
        print(f"{sid}: {count} items, scale {k:.3f}")
    OUT.write_text(
        "/* Generated by scripts/typical-gen/extract-bogen.py from Bogen's connectivity drawings. Do not edit. */\n"
        'import type { SymbolAsset } from "./types.ts";\n\n'
        f"export const BOGEN_SYMBOLS: Record<string, SymbolAsset> = {json.dumps(out, separators=(',', ':'))};\n"
    )
    print(f"wrote {OUT.relative_to(ROOT)} ({OUT.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
