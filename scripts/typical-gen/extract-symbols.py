"""Lift Schneider's symbols out of SE-011 as normalized vector assets.

    python3 scripts/typical-gen/extract-symbols.py "<SE-011 ... 99 pages.pdf>"

The PDF is vector. For each symbol this reads the exact paths (and the few
embedded product pictures) inside a clip with PyMuPDF `page.get_drawings()`,
drops the duplicates Schneider's CAD export stacks on top of each other, and
writes them relative to an origin in paper inches to
src/document/typical-gen/symbols/schneider-symbols.ts. Anchors are points the
generator hooks onto (wire ends, text positions), also in inches.

The two camera symbols carry Axis's product pictures exactly as Schneider
placed them on SEC-O01 (raster in the PDF, so they stay raster). These
typicals are EDC's internal installer drawings; Isaiah approved using the
manufacturer art the same way Schneider does.
"""
import base64
import json
import sys
from pathlib import Path

import pymupdf

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "src/document/typical-gen/symbols/schneider-symbols.ts"

# id: (page, clip x0 y0 x1 y1 in pt, origin pt, anchors pt (absolute), skip widths, note)
SYMBOLS = {
    "screwTerminal": (81, (92.8, 684.5, 98.5, 690.2), (95.63, 687.37), {"wire": (95.63, 684.0)}, (), "Card reader screw terminal, SEC-L01"),
    "openTerminal": (81, (184.0, 688.0, 189.5, 693.5), (186.75, 690.75), {"wire": (186.75, 688.5), "leg": (186.75, 693.0)}, (), "Pigtail terminal circle, door contact"),
    "spliceDot": (81, (184.5, 650.3, 189.0, 654.7), (186.75, 652.5), {}, (), "Splice dot, conductor to pigtail"),
    "contactNO": (81, (182.9, 708.0, 190.6, 713.6), (186.75, 708.75), {"top": (186.75, 708.75), "bottom": (186.75, 713.25)}, (), "Normally open contact plates"),
    "contactNC": (81, (196.4, 699.4, 204.0, 716.0), (200.25, 708.75), {"top": (200.25, 708.75), "bottom": (200.25, 713.25)}, (), "Normally closed contact plates with slash"),
    "coil": (81, (244.9, 710.5, 259.6, 716.0), (245.47, 711.0), {"left": (245.47, 711.0), "right": (258.97, 711.0), "core": (245.47, 715.5)}, (), "Lock coil, 2-pitch span"),
    "cableTagLeft": (81, (116.5, 362.8, 129.6, 368.7), (126.0, 366.75), {"textEnd": (116.7, 364.99)}, (0.72, 1.0), "Cable code tag, label on the left"),
    "cableTagRight": (81, (265.5, 610.4, 278.5, 616.2), (269.16, 614.25), {"textStart": (279.19, 612.53)}, (0.72, 1.0), "Cable code tag, label on the right"),
    "stripPin": (81, (250.2, 556.2, 253.8, 591.3), (252.0, 558.0), {"top": (252.0, 558.0), "bottom": (252.0, 589.5)}, (), "Power transfer hinge pin: dot, wire, dot"),
    "labelBox": (81, (122.4, 314.8, 129.6, 355.7), (126.0, 315.0), {"bottom": (126.0, 355.5)}, (), "Cable label box"),
    "keyBubble": (81, (217.0, 86.7, 224.0, 93.7), (220.5, 90.22), {}, (), "Circled key number"),
    "hiddenBox": (81, (125.8, 53.8, 135.2, 63.2), (130.5, 58.5), {}, (), "Junction box on the far face, dashed"),
    "conduitTap": (81, (104.2, 83.9, 107.4, 87.2), (105.75, 85.5), {}, (), "Open circle where a callout leader meets a conduit"),
    "dimArrowDown": (81, (88.2, 156.8, 91.8, 162.1), (90.0, 162.0), {}, (), "Dimension arrowhead, tip at origin"),
    "lever": (81, (116.8, 128.6, 122.9, 132.4), (118.69, 130.5), {}, (), "Entry-side lever"),
    "outletSection": (95, (224.2, 120.7, 233.4, 125.1), (228.8, 122.89), {}, (), "Telecom outlet in section"),
    "calloutArrow": (95, (228.7, 115.5, 232.6, 121.0), (228.8, 120.92), {}, (), "Filled callout arrowhead, tip at origin"),
    "cameraRecessed": (95, (168.0, 108.8, 221.2, 149.3), (194.62, 130.02), {"keyCamera": (194.62, 144.65), "keyKit": (194.62, 130.02), "cord": (200.25, 125.52), "rodTop": (194.62, 111.5)}, (0.5,), "Axis dome in its recessed mount kit: Axis's picture as Schneider placed it, plus the dome outline"),
    "cameraSurface": (95, (408.3, 87.9, 451.2, 118.3), (429.75, 88.07), {"keyCamera": (429.75, 110.57)}, (0.5,), "Axis dome, surface mount: Axis's picture as Schneider placed it"),
    "cordRecessed": (95, (199.0, 110.0, 296.0, 132.0), (194.62, 130.02), {"patchTap": (212.06, 112.15), "cableTap": (249.03, 119.72), "outletTip": (228.8, 120.92)}, (), "Patch cord up out of the camera, telecom outlet, CAT6 cable on (recessed view)"),
    "cordSurface": (95, (423.0, 79.4, 517.0, 89.0), (430.87, 79.55), {"patchTap": (424.67, 83.52), "cableTap": (462.26, 82.21), "outletTip": (442.97, 84.7), "boxTip": (415.12, 83.25)}, (), "Patch cord in the surface box, outlet, cable along the slab (surface view)"),
    "surfaceBox": (95, (415.0, 79.4, 446.8, 88.2), (430.87, 79.55), {"outlet": (438.6, 82.73), "cordIn": (425.25, 88.07), "cableOut": (446.62, 81.8)}, (), "Surface junction box under the slab"),
}


def seg_list(d: dict, ox: float, oy: float) -> list:
    k = lambda p: [round((p.x - ox) / 72, 5), round((p.y - oy) / 72, 5)]
    segs = []
    last = None
    for it in d["items"]:
        if it[0] == "re":
            r = it[1]
            pts = [pymupdf.Point(r.x0, r.y0), pymupdf.Point(r.x1, r.y0), pymupdf.Point(r.x1, r.y1), pymupdf.Point(r.x0, r.y1)]
            segs += [["M", *k(pts[0])], ["L", *k(pts[1])], ["L", *k(pts[2])], ["L", *k(pts[3])], ["Z"]]
            last = None
            continue
        start = it[1]
        if last is None or abs(last.x - start.x) > 1e-3 or abs(last.y - start.y) > 1e-3:
            segs.append(["M", *k(start)])
        if it[0] == "l":
            segs.append(["L", *k(it[2])])
            last = it[2]
        elif it[0] == "c":
            segs.append(["C", *k(it[2]), *k(it[3]), *k(it[4])])
            last = it[4]
    if d.get("closePath"):
        segs.append(["Z"])
    return segs


def extract(doc, page, clip, origin, skip, art=False):
    p = doc[page - 1]
    clip = pymupdf.Rect(*clip)
    ox, oy = origin
    seen = set()
    prims = []
    for d in p.get_drawings():
        if not clip.contains(d["rect"]) or round(d.get("width") or 0, 2) in skip:
            continue
        # Product art: callout taps (tiny open circles) belong to the callouts, not the art.
        if art and d["rect"].width < 3.5 and d["rect"].height < 3.5 and d["type"] == "s":
            continue
        segs = seg_list(d, ox, oy)
        key = (d["type"], round(d.get("width") or 0, 2), json.dumps(segs))
        if key in seen:
            continue
        seen.add(key)
        stroke = d["type"] in ("s", "fs")
        fill = d.get("fill") if d["type"] in ("f", "fs") else None
        prim = {"t": "path", "segs": segs, "w": round(d.get("width") or 0, 3) if stroke else 0}
        if fill is not None:
            prim["fill"] = "#%02x%02x%02x" % tuple(round(c * 255) for c in fill)
        if d.get("dashes") and d["dashes"] not in ("[] 0", "[]0"):
            prim["dash"] = [float(v) for v in d["dashes"].split("]")[0].strip("[ ").split()]
        prims.append(prim)
    for img in p.get_images(full=True):
        for r in p.get_image_rects(img[0]):
            if clip.contains(r):
                data = doc.extract_image(img[0])
                href = f"data:image/{data['ext']};base64," + base64.b64encode(data["image"]).decode()
                prims.insert(0, {"t": "image", "x": round((r.x0 - ox) / 72, 5), "y": round((r.y0 - oy) / 72, 5), "w": round(r.width / 72, 5), "h": round(r.height / 72, 5), "href": href})
    return prims


def main() -> None:
    doc = pymupdf.open(sys.argv[1])
    out = {}
    for sid, (page, clip, origin, anchors, skip, note) in SYMBOLS.items():
        prims = extract(doc, page, clip, origin, skip, art=sid in ("cameraRecessed", "cameraSurface", "surfaceBox", "cordRecessed", "cordSurface"))
        if not prims:
            raise SystemExit(f"{sid}: nothing inside the clip")
        out[sid] = {
            "source": f"SE-011 page {page}: {note}",
            "anchors": {k: [round((x - origin[0]) / 72, 5), round((y - origin[1]) / 72, 5)] for k, (x, y) in anchors.items()},
            "prims": prims,
        }
        print(f"{sid}: {len(prims)} prims")
    body = json.dumps(out, indent=1)
    OUT.write_text(
        "/* Generated by scripts/typical-gen/extract-symbols.py from Schneider SE-011 (Isaiah's files). Do not edit. */\n"
        'import type { SymbolAsset } from "./types.ts";\n\n'
        f"export const SCHNEIDER_SYMBOLS: Record<string, SymbolAsset> = {body};\n"
    )
    print(f"wrote {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
