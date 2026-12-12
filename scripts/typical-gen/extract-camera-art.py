"""Lift camera and mount line art out of Axis's public dimension-drawing PDFs.

    python3 scripts/typical-gen/extract-camera-art.py <dir with the Axis PDFs> [--preview <dir>]

Same method as extract-axis.py (PyMuPDF `get_drawings()`, line work only, no
fill, no raster), but each view is stored at the product's REAL size in
inches, read from the scale printed in the drawing's title block (1:N), with
the origin on the mounting face. The typical generator scales it to each
mounting view. Arrowheads (the only filled paths on these sheets) and
dimension lines that cross the clip edge are left out.

Convention: after `turn`, the mounting face is at the top and the body hangs
down (+y), so a ceiling view places it as is, a wall view turns it 90 degrees.

Sources (public dimension drawings, read 2026-10-01): each PDF is the
dimension drawing linked from https://www.axis.com/en-us/products/<product>/support,
saved under the name in the table (p3265-lv.pdf and tp3202.pdf are the
P3265-LV and TP3202 drawings named in extract-axis.py). Products: P3265-LV,
P3265-LVE, P3245-LV, P3245-V, P3245-LVE, P3247-LVE, P3807-PVE, P3827-PVE,
P3727-PLE, P4705-PLVE, M3045-V, M3065-V, M3075-V, M3068-P, P1445-LE,
Q8414-LVS, F2105-RE, F1035-E, FA1105, F9111, F41, FA54, and mounts T91E61,
T91H61, T91A64, T91B57, T91B50, TQ3101-E, TP3103-E, T94T01D, T94B02D,
T94N01D, T94V02D, TQ3201-E, TP3201, TP3202, T94B05L, T94M02L, TM3201,
TQ1601-E, T94B01P, T94S01P. Isaiah approved manufacturer art in EDC's
internal shop drawings.
"""
import json
import sys
from pathlib import Path

import pymupdf

sys.path.insert(0, str(Path(__file__).parent))
from camera_art_traced import TRACED, traced  # noqa: E402
from camera_art_rc import RC, build as rc_art  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "src/document/typical-gen/symbols/camera-art.ts"

# id: file, view clip on the page as shown (pt), drawing scale N (1:N), turn, origin (fx, fy of the
# turned view's ink box), anchors {name: (fx, fy)}, note.
# turn: "flip" = upside down; "ccw" = a quarter turn so the right side comes to the top; "" = as drawn.
A = {
    "axisP3265LV": ("p3265-lv.pdf", (54, 286, 172, 378), 4, "flip", (0.5, 0), {}, "AXIS P3265-LV dome, front view, hung from its base"),
    "axisP3265LVE": ("dimension-drawing-axis-p3265-lve-dome-camera-en-US-358423.pdf", (42, 250, 180, 378), 4, "flip", (0.5, 0), {}, "AXIS P3265-LVE dome with weathershield, front view, hung from its base"),
    "axisP3245LVE": ("axis-p3245-lve-network-camera-en-US-114877.pdf", (470, 202, 612, 330), 4, "flip", (0.5, 0), {}, "AXIS P3245-LVE dome with weathershield, front view, hung from its base"),
    "axisP3245LVEwall": ("axis-p3245-lve-network-camera-en-US-114877.pdf", (290, 222, 410, 334), 4, "ccw", (0.5, 0), {}, "AXIS P3245-LVE dome with weathershield, side view: wall plate on top, dome out"),
    "axisP3807PVE": ("axis-p3807-pve-network-camera-en-US-110223.pdf", (110, 198, 240, 332), 5, "flip", (0.5, 0), {}, "AXIS P3807-PVE 180 degree panoramic, front view, hung from its base"),
    "axisP3827PVE": ("dimension-drawing-axis-p3827-pve-panoramic-camera-en-US-392503.pdf", (58, 216, 185, 358), 5, "flip", (0.5, 0), {}, "AXIS P3827-PVE 180 degree panoramic, front view, hung from its base"),
    "axisP4705PLVE": ("dimension-drawing-axis-p4705-plve-panoramic-camera-en-US-367947.pdf", (62, 250, 218, 348), 4, "flip", (0.5, 0), {}, "AXIS P4705-PLVE dual-sensor panoramic, front view, hung from its base"),
    # Schneider's own view (RC R1): the view he pictured, both domes. RC Q2 has no matching Axis view: camera_art_traced.py.
    "axisP4705PLVEfront": ("dimension-drawing-axis-p4705-plve-panoramic-camera-en-US-367947.pdf", (386, 250, 546, 346), 4, "flip", (0.5, 0), {}, "AXIS P4705-PLVE dual-sensor panoramic, front view (both domes) without its weathershield, hung from its base"),
    "axisM3068P": ("axis-m3068-p-network-camera-en-US-115953.pdf", (46, 274, 151, 332), 3, "flip", (0.5, 0), {}, "AXIS M3068-P 360 degree fisheye, side view, hung from its base"),
    "axisM3045V": ("axis-m3045-v-network-camera-en-US-111615.pdf", (328, 406, 478, 498), 2, "", (0.5, 0), {}, "AXIS M3045-V mini dome, side view, base on top"),
    "axisP1445LE": ("axis-p1445-le-network-camera-en-US-111650.pdf", (272, 236, 426, 322), 5, "ccw", (0.5, 0), {}, "AXIS P1445-LE bullet, side view: wall plate on top, lens down"),
    "axisQ8414LVS": ("axis-q8414-lvs-network-camera-en-US-111808.pdf", (318, 338, 411, 430), 7, "", (0, 0), {}, "AXIS Q8414-LVS corner camera, side view, wall corner at the top left"),
    "axisT91E61": ("m-axis-t91e61-wall-mount-en-US-108451.pdf", (332, 242, 450, 338), 4, "", (1, 0.5), {"thread": (0.17, 1)}, "AXIS T91E61 wall mount, side view: wall plate on the right, thread down"),
    "axisTQ3101E": ("m-dimension-drawing-axis-tq3101-e-pendant-kit-en-US-398061.pdf", (46, 236, 188, 298), 7, "", (0.5, 0), {"camera": (0.5, 1)}, "AXIS TQ3101-E pendant kit, side view, thread on top"),
    "axisT94T01D": ("m-axis-t94t01d-pendant-kit-en-US-375130.pdf", (66, 214, 242, 332), 3, "flip", (0.5, 0), {"camera": (0.5, 1)}, "AXIS T94T01D pendant kit, side view, thread on top"),
    "axisT91B57": ("m-axis-t91b57-pole-mount-en-US-110795.pdf", (316, 184, 372, 362), 4, "", (1, 0.5), {"arm": (0, 0.5)}, "AXIS T91B57 pole mount, side view: pole side on the right"),
    "axisT91A64": ("m-axis-t91a64-corner-bracket-en-US-108459.pdf", (44, 234, 154, 348), 5, "", (1, 0.5), {"arm": (0, 0.5)}, "AXIS T91A64 corner bracket, side view: corner side on the right"),
    "axisTQ3201E": ("m-axis-tq3201-e-recessed-mount-en-US-351707.pdf", (42, 252, 190, 354), 5, "flip", (0.5, 1), {}, "AXIS TQ3201-E recessed mount, side view, flange at the ceiling, can up"),
    "axisT91B50": ("m-axis-t91b50-telescopic-ceiling-mount-en-US-111848.pdf", (186, 84, 234, 392), 11, "", (0.5, 0), {"camera": (0.5, 1)}, "AXIS T91B50 telescopic ceiling mount, side view"),
    "axisTQ1601E": ("m-axis-tq1601-e-conduit-back-box-en-US-267930.pdf", (302, 230, 374, 358), 3, "ccw", (0.5, 0), {"camera": (0.5, 1)}, "AXIS TQ1601-E conduit back box, side view, wall face on top"),
    # Second batch (2026-10-01): the rest of the parts Schneider's camera typicals name.
    "axisP3727PLE": ("n-axis-p3727-ple-panoramic-camera-en-US-336083.pdf", (270, 276, 414, 346), 5, "flip", (0.5, 0), {}, "AXIS P3727-PLE multisensor panoramic, front view, hung from its base"),
    "axisM3065V": ("n-axis-m3065-v-network-camera-en-US-114732.pdf", (672, 252, 804, 345), 2, "flip", (0.5, 0), {}, "AXIS M3065-V mini dome, front view, hung from its base"),
    "axisM3075V": ("n-axis-m3075-v-network-camera-en-US-114736.pdf", (672, 252, 804, 345), 2, "flip", (0.5, 0), {}, "AXIS M3075-V mini dome, front view, hung from its base"),
    "axisP3247LVE": ("n-axis-p3247-lve-network-camera-en-US-116572.pdf", (28, 226, 168, 360), 4, "flip", (0.5, 0), {}, "AXIS P3247-LVE dome with weathershield, front view, hung from its base"),
    "axisP3245LV": ("n-axis-p3245-lv-network-camera-en-US-114875.pdf", (10, 260, 158, 360), 3, "flip", (0.5, 0), {}, "AXIS P3245-LV dome, front view, hung from its base"),
    "axisP3245V": ("n-axis-p3245-v-network-camera-en-US-114879.pdf", (10, 260, 158, 360), 3, "flip", (0.5, 0), {}, "AXIS P3245-V dome, front view, hung from its base"),
    "axisF2105RE": ("n-dimension-drawing-axis-f2105-re-standard-sensor-en-US-388722.pdf", (430, 393, 480, 488), 2, "flip", (0.5, 0), {}, "AXIS F2105-RE sensor, side view, thread up, lens down"),
    "axisF1035E": ("n-axis-f1035-e-sensor-unit-en-US-111540.pdf", (228, 135, 320, 188), 2, "ccw", (0.5, 0), {}, "AXIS F1035-E sensor, side view, cable up, lens down"),
    "axisFA1105": ("n-axis-fa1105-sensor-unit-en-US-111574.pdf", (370, 262, 438, 355), 1, "", (0.5, 0), {}, "AXIS FA1105 sensor unit, side view, thread up, lens down"),
    "axisF9111": ("n-dimension-drawing-axis-f9111-main-unit-en-US-352365.pdf", (226, 200, 350, 266), 3, "", (0.5, 1), {}, "AXIS F9111 main unit, side view, standing"),
    "axisF41": ("n-axis-f41-main-unit-en-US-111532.pdf", (458, 264, 582, 324), 3, "", (0.5, 1), {}, "AXIS F41 main unit, side view, standing"),
    "axisFA54": ("n-axis-fa54-main-unit-en-US-111544.pdf", (203, 216, 478, 266), 2.264, "", (0.5, 1), {}, "AXIS FA54 main unit, side view, standing (sheet says N/A; scaled to its 216 mm length)"),
    "axisT94B05L": ("n-axis-t94b05l-recessed-mount-en-US-107618.pdf", (618, 203, 748, 334), 3, "", (0.5, 1), {}, "AXIS T94B05L recessed mount, side view, trim at the ceiling, can up"),
    "axisTP3202": ("tp3202.pdf", (6, 243, 192, 366), 4, "flip", (0.5, 1), {}, "AXIS TP3202 recessed mount, side view with the tile bracket, trim at the ceiling, rod up"),
    "axisTP3201": ("n-axis-tp3201-recessed-mount-en-US-115076.pdf", (18, 238, 172, 348), 4, "flip", (0.5, 1), {}, "AXIS TP3201 recessed mount, side view, trim at the ceiling, can up"),
    "axisT94M02L": ("n-axis-t94m02l-recessed-mount-en-US-107834.pdf", (583, 186, 722, 280), 5, "", (0.5, 1), {}, "AXIS T94M02L recessed mount, side view, trim at the ceiling, can up"),
    "axisTM3201": ("n-axis-tm3201-recessed-mount-en-US-115078.pdf", (213, 218, 307, 334), 4, "flip", (0.5, 0.72), {}, "AXIS TM3201 recessed mount with its mini dome, side view, trim at the face, box behind"),
    "axisT94B02D": ("n-axis-t94b02d-pendant-kit-en-US-110248.pdf", (604, 244, 728, 332), 2, "flip", (0.5, 0), {"camera": (0.5, 1)}, "AXIS T94B02D pendant kit, side view, thread on top"),
    "axisTP3103E": ("n-dimension-drawing-axis-tp3103-e-pendant-kit-en-US-495554.pdf", (43, 238, 182, 308), 5, "", (0.5, 0), {"camera": (0.5, 1)}, "AXIS TP3103-E pendant kit, side view, thread on top"),
    "axisT94N01D": ("n-axis-t94n01d-pendant-kit-en-US-110697.pdf", (643, 252, 827, 302), 5, "flip", (0.5, 0), {"camera": (0.5, 1)}, "AXIS T94N01D pendant kit, side view, thread on top"),
    "axisT94V02D": ("n-axis-t94v02d-pendant-kit-en-US-110778.pdf", (626, 230, 774, 314), 5, "flip", (0.5, 0), {"camera": (0.5, 1)}, "AXIS T94V02D pendant kit, side view, thread on top"),
    "axisT94B01P": ("n-axis-t94b01p-conduit-back-box-en-US-109835.pdf", (588, 258, 712, 304), 3, "flip", (0.5, 0), {"camera": (0.5, 1)}, "AXIS T94B01P conduit back box, side view, wall face on top"),
    "axisT94S01P": ("n-axis-t94s01p-conduit-back-box-en-US-109985.pdf", (506, 288, 608, 334), 4, "flip", (0.5, 0), {"camera": (0.5, 1)}, "AXIS T94S01P conduit back box, side view, wall face on top"),
    "axisT91H61": ("n-axis-t91h61-wall-mount-en-US-115560.pdf", (266, 230, 418, 326), 8, "", (1, 0.5), {"thread": (0.2, 1)}, "AXIS T91H61 wall mount, side view: wall plate on the right, thread down"),
}

# Items left out of a view (display pt): an item stays only when wholly inside a `keep` rect and not wholly inside a `drop` rect.
# P4705-PLVE front: Schneider shows the camera without its weathershield (the arch, its feet and inner edges).
CUT = {
    "axisP4705PLVEfront": {
        "keep": [(386, 302, 546, 346), (411, 280.6, 519, 312)],
        "drop": [(400, 302, 413, 310.5), (516, 302, 530, 310.5), (410, 281, 418.5, 305.5), (511, 281, 520, 305.5), (438, 280, 442, 283), (487, 280, 491, 283)],
    },
}

WEIGHTS = {0.72: 0.25, 0.5: 0.25, 0.36: 0.18, 0.25: 0.18}


def turned(p, kind):
    if kind == "flip":
        return pymupdf.Point(p.x, -p.y)
    if kind == "ccw":
        return pymupdf.Point(p.y, -p.x)
    return pymupdf.Point(p.x, p.y)


def arrowhead(d) -> bool:
    """Dimension arrowheads: small filled triangles. Other fills are Axis's outlines drawn as thin filled shapes."""
    return d["type"] == "f" and len(d["items"]) <= 4 and max(d["rect"].width, d["rect"].height) < 8


def item_points(it):
    if it[0] == "re":
        return [it[1].tl, it[1].tr, it[1].br, it[1].bl]
    if it[0] == "qu":
        return [it[1].ul, it[1].ur, it[1].lr, it[1].ll]
    return [q for q in it[1:] if isinstance(q, pymupdf.Point)]


def extract(src: Path, sid, spec):
    name, clip, n, turn, origin, anchors, note = spec
    page = pymupdf.open(src / name)[0]
    rot = page.rotation_matrix
    win = pymupdf.Rect(clip)
    # Axis often draws several views in one path: keep each item whose points all fall in the view's window.
    kept = []
    for d in page.get_drawings():
        r = d["rect"] * rot  # a straight line has an empty rect, so test with a grown one
        if arrowhead(d) or not pymupdf.Rect(r.x0 - 1, r.y0 - 1, r.x1 + 1, r.y1 + 1).intersects(win):
            continue
        items = [it for it in d["items"] if all(win.contains(q * rot) for q in item_points(it))]
        cut = CUT.get(sid)
        if cut:
            within = lambda it, rs: any(all(pymupdf.Rect(r).contains(q * rot) for q in item_points(it)) for r in rs)
            items = [it for it in items if within(it, cut["keep"]) and not within(it, cut["drop"])]
        if items:
            kept.append((0.12 if d["type"] == "f" else WEIGHTS.get(round(d.get("width") or 0, 2), 0.18), items))
    pts = lambda q: turned(q * rot, turn)
    allp = [pts(q) for _, items in kept for it in items for q in item_points(it)]
    if not allp:
        raise SystemExit(f"{sid}: nothing in the clip")
    bb = pymupdf.Rect(min(q.x for q in allp), min(q.y for q in allp), max(q.x for q in allp), max(q.y for q in allp))
    k = n / 72  # page points to real inches
    ox, oy = bb.x0 + origin[0] * bb.width, bb.y0 + origin[1] * bb.height
    tx = lambda q: [round((pts(q).x - ox) * k, 3), round((pts(q).y - oy) * k, 3)]
    by_w: dict = {}
    for w, items in kept:
        segs = by_w.setdefault(w, [])
        last = None
        for it in items:
            if it[0] in ("re", "qu"):
                q = [tx(p) for p in item_points(it)]
                segs += [["M", *q[0]], ["L", *q[1]], ["L", *q[2]], ["L", *q[3]], ["Z"]]
                last = None
                continue
            a = tx(it[1])
            end = tx(it[2] if it[0] == "l" else it[4])
            if last != a:
                segs.append(["M", *a])
            segs.append(["L", *end] if it[0] == "l" else ["C", *tx(it[2]), *tx(it[3]), *end])
            last = end
    prims = [{"t": "path", "segs": s, "w": w} for w, s in sorted(by_w.items(), reverse=True) if s]
    size = [round(bb.width * k, 3), round(bb.height * k, 3)]
    anc = {a: [round((bb.x0 + f[0] * bb.width - ox) * k, 4), round((bb.y0 + f[1] * bb.height - oy) * k, 4)] for a, f in anchors.items()}
    anc["min"] = [round((bb.x0 - ox) * k, 4), round((bb.y0 - oy) * k, 4)]
    anc["max"] = [round((bb.x1 - ox) * k, 4), round((bb.y1 - oy) * k, 4)]
    print(f"{sid}: {sum(len(i) for _, i in kept)} items, {size[0]} x {size[1]} in")
    return {"source": f"Axis {name} (1:{n}): {note}", "anchors": anc, "prims": prims}


def main() -> None:
    src = Path(sys.argv[1])
    out = {sid: extract(src, sid, spec) for sid, spec in A.items()}
    out.update({sid: traced(sid) for sid in TRACED})
    out.update({sid: rc_art(sid, out) for sid in RC})  # Rock Center mounts set on Schneider's pictures
    OUT.write_text(
        "/* Generated by scripts/typical-gen/extract-camera-art.py from Axis's public dimension drawings. Real inches. Do not edit. */\n"
        'import type { SymbolAsset } from "./types.ts";\n\n'
        f"export const CAMERA_ART: Record<string, SymbolAsset> = {json.dumps(out, separators=(',', ':'))};\n"
    )
    print(f"wrote {OUT.relative_to(ROOT)} ({OUT.stat().st_size // 1024} KB)")
    if "--preview" in sys.argv:
        prev = Path(sys.argv[sys.argv.index("--preview") + 1])
        for sid, a in out.items():
            xs = [s[i] for p in a["prims"] for s in p["segs"] for i in range(1, len(s), 2)]
            ys = [s[i] for p in a["prims"] for s in p["segs"] for i in range(2, len(s), 2)]
            x0, y0 = min(xs), min(ys)
            body = "".join(
                f'<path d="{"".join(s[0] + " ".join(str(v) for v in s[1:]) for s in p["segs"])}" stroke="#000" fill="none" stroke-width="{p["w"] / 72}"/>'
                for p in a["prims"]
            )
            (prev / f"{sid}.svg").write_text(
                f'<svg xmlns="http://www.w3.org/2000/svg" width="{(max(xs) - x0) * 40 + 20}" height="{(max(ys) - y0) * 40 + 20}" '
                f'viewBox="{x0 - 0.25} {y0 - 0.25} {max(xs) - x0 + 0.5} {max(ys) - y0 + 0.5}"><rect x="{x0 - 1}" y="{y0 - 1}" width="99" height="99" fill="#fff"/>'
                f'<circle cx="0" cy="0" r="0.15" fill="red"/>{body}</svg>'
            )


if __name__ == "__main__":
    main()
