"""Scene lift: copy a Schneider camera typical column by construction.

    SCHNEIDER_DIR=<references/schneider> python3 scripts/typical-gen/lift-scene.py [region ...]

For each region in scripts/typical-gen/scene-regions/*.json it reads the PDF
column with PyMuPDF (get_drawings, rawdict text, image boxes; scene_lift_pdf.py)
and writes src/document/typical-gen/scenes/<region>.ts: every path and every
word in paper inches from the column's top-left, in page paint order.
Left out: the device rasters (each becomes an `art` box the generator fills
with crisp vector art) and revision clouds and deltas (job revision marks).
See docs/ui/build-v3/typical-gen/COMPARE.md, "Scene lift".
"""
import glob
import json
import os
import re
import sys

import pymupdf

sys.path.insert(0, os.path.dirname(__file__))
from scene_lift_pdf import clip_line, drawings, fmt, images, ink_box, texts  # noqa: E402
from scene_lift_hatch import flatten, hatch, tile_marks, to_cell  # noqa: E402
from scene_lift_trace import has_smask, posterize, trace  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "../.."))
OUT = os.path.join(ROOT, "src/document/typical-gen/scenes")
PDFS = {
    "rc": "Rockefeller Center Hotel/SE-011 Security Shop Drawing Rev2 - 05.06.25 - 99 pages.pdf",
    "550": "550 Madison/550 Madison - Security Shop Drawing Submittal Rev2 - 2021-04-28 - 77 pages.pdf",
    "col": "Columbia University/Columbia Site O - Security Shop Drawings Rev4 - 2024-03-01 - 68 pages.pdf",
    "gx": "Project Galaxy - 310 Hudson/Galaxy Core and Shell - Combined Rev3 - 2023-04-26 - 158 pages.pdf",
}
SOURCES = {"rc": "SE-011 Rev2 (Rock Center)", "550": "550 Madison submittal Rev2", "col": "Columbia Site O Rev4", "gx": "Galaxy Core and Shell Rev3"}


def inside(b, r, e=0.3):
    return b[0] >= r[0] - e and b[1] >= r[1] - e and b[2] <= r[2] + e and b[3] <= r[3] + e


def is_cloud(d):
    """A revision cloud: a long chain of arcs and nothing else."""
    curves = sum(1 for op, _ in d["segs"] if op == "c")
    lines = sum(1 for op, _ in d["segs"] if op != "c")
    w, h = d["bbox"][2] - d["bbox"][0], d["bbox"][3] - d["bbox"][1]
    return curves >= 16 and lines <= 2 and max(w, h) > 40 and d["fill"] is None


def cloud_arcs(ds):
    """Revision clouds drawn piece by piece (Galaxy): curve-only strokes chained end to end, 3 or more pieces and 16 or more arcs in a chain."""
    arcs = [d for d in ds if d["fill"] is None and d["stroke"] and d["w"] >= 0.5 and d["segs"] and all(op == "c" for op, _ in d["segs"]) and len(d["segs"]) <= 16
            and max(d["bbox"][2] - d["bbox"][0], d["bbox"][3] - d["bbox"][1]) < 80]
    key = lambda p: (round(p.x * 2), round(p.y * 2))
    ends = {}
    for k, d in enumerate(arcs):
        a, b = d["segs"][0][1][0], d["segs"][-1][1][3]
        if key(a) == key(b):
            continue  # a closed circle (a key balloon), not an arc
        for p in (a, b):
            ends.setdefault(key(p), []).append(k)
    parent = list(range(len(arcs)))
    find = lambda k: k if parent[k] == k else find(parent[k])
    for ks in ends.values():
        for k in ks[1:]:
            parent[find(k)] = find(ks[0])
    size, curves, box = {}, {}, {}
    for k in range(len(arcs)):
        r, b = find(k), arcs[k]["bbox"]
        size[r] = size.get(r, 0) + 1
        curves[r] = curves.get(r, 0) + len(arcs[k]["segs"])
        o = box.get(r, b)
        box[r] = (min(o[0], b[0]), min(o[1], b[1]), max(o[2], b[2]), max(o[3], b[3]))
    # A cloud rings a detail or a callout in a heavy pen: a long chain (a device's curved outline is short and fine).
    big = lambda r: max(box[r][2] - box[r][0], box[r][3] - box[r][1]) > 60
    return {arcs[k]["seq"] for k in range(len(arcs)) if size[find(k)] >= 3 and curves[find(k)] >= 16 and big(find(k))}


def path_d(d, rect, conv):
    """SVG-style path data in inches; straight lines clipped to the column."""
    parts, cur = [], None
    for op, pts in d["segs"]:
        if op == "l":
            c = clip_line((pts[0].x, pts[0].y), (pts[1].x, pts[1].y), rect)
            if not c:
                cur = None
                continue
            a, b = conv(*c[0]), conv(*c[1])
            if a == b:
                continue
            if cur != a:
                parts.append(f"M{fmt(a[0])} {fmt(a[1])}")
            parts.append(f"L{fmt(b[0])} {fmt(b[1])}")
            cur = b
        elif op == "c" and all(q.x < rect[0] for q in pts) or op == "c" and all(q.x > rect[2] for q in pts) or op == "c" and all(q.y < rect[1] for q in pts) or op == "c" and all(q.y > rect[3] for q in pts):
            cur = None
        elif op == "c":
            p = [conv(q.x, q.y) for q in pts]
            if cur != p[0]:
                parts.append(f"M{fmt(p[0][0])} {fmt(p[0][1])}")
            parts.append("C" + " ".join(f"{fmt(x)} {fmt(y)}" for x, y in p[1:]))
            cur = p[3]
        else:
            xs, ys = [q.x for q in pts], [q.y for q in pts]
            square = len({round(v, 2) for v in xs}) == 2 and len({round(v, 2) for v in ys}) == 2
            if max(xs) < rect[0] or min(xs) > rect[2] or max(ys) < rect[1] or min(ys) > rect[3]:
                cur = None
                continue
            if not inside((min(xs), min(ys), max(xs), max(ys)), rect, 0.6):
                if d["fill"] and square:
                    a = (max(min(xs), rect[0]), max(min(ys), rect[1]), min(max(xs), rect[2]), min(max(ys), rect[3]))
                    pts = [pymupdf.Point(a[0], a[1]), pymupdf.Point(a[2], a[1]), pymupdf.Point(a[2], a[3]), pymupdf.Point(a[0], a[3])]
                else:
                    ring = list(pts) + [pts[0]]
                    for k in range(len(pts)):
                        c = clip_line((ring[k].x, ring[k].y), (ring[k + 1].x, ring[k + 1].y), rect)
                        if c and (abs(c[0][0] - c[1][0]) > 1e-6 or abs(c[0][1] - c[1][1]) > 1e-6):
                            a, b = conv(*c[0]), conv(*c[1])
                            parts.append(f"M{fmt(a[0])} {fmt(a[1])}L{fmt(b[0])} {fmt(b[1])}")
                    cur = None
                    continue
            p = [conv(q.x, q.y) for q in pts]
            parts.append(f"M{fmt(p[0][0])} {fmt(p[0][1])}" + "".join(f"L{fmt(x)} {fmt(y)}" for x, y in p[1:]) + "Z")
            cur = None
    if d["close"] and parts:
        parts.append("Z")
    return "".join(parts)


BINDS = {}


def lift(name, cfg, pdf_dir, ox=0.0, raw_items=False):
    doc = pymupdf.open(os.path.join(pdf_dir, PDFS[cfg["pdf"]]))
    page = doc[cfg["page"] - 1]
    rect = cfg["rect"]
    x0, y0 = rect[0], rect[1]
    conv = lambda x, y: (round((x - x0) / 72 + ox, 4), round((y - y0) / 72, 4))
    drops = [tuple(r) for r in cfg.get("drop", [])]
    devices = cfg.get("device", []) + [a for a in cfg.get("art", []) if "img" not in a]
    tags = cfg.get("tags", [])
    items, seen, report = [], set(), {"clouds": 0, "dropped": 0}
    W, H = rect[2] - rect[0], rect[3] - rect[1]
    # Ownership: what lies (by its middle) in `own` belongs to this typical; `rect` is the frame. A last column on a page owns the margin to its right.
    own = cfg.get("own", rect)
    ds = drawings(page, own)
    # Chains are found over the whole page: a cloud may cross into the next column.
    arcs = cloud_arcs(drawings(page, (-1e4, -1e4, 1e4, 1e4))) if cfg.get("cloudArcs", False) else set()
    for d in ds:
        if cfg.get("clouds", False) and (is_cloud(d) or d["seq"] in arcs):
            report["clouds"] += 1
            continue
        if any(inside(d["bbox"], r) for r in drops):
            report["dropped"] += 1
            continue
        tag = ""
        bw, bh = d["bbox"][2] - d["bbox"][0], d["bbox"][3] - d["bbox"][1]
        if (bh > 0.9 * H and bw < 2) or (bw > 0.9 * W and bh < 2) or not inside(d["bbox"], rect, 3) and (bw > 0.9 * W or bh > 0.9 * H):
            tag = "frame"
        whole = not tag and bw < 0.6 * W and bh < 0.6 * H
        if whole:
            # A piece of one detail belongs to the column holding its middle, drawn whole (a leader may reach past the window).
            cx, cy = (d["bbox"][0] + d["bbox"][2]) / 2, (d["bbox"][1] + d["bbox"][3]) / 2
            if not (own[0] <= cx <= own[2] and own[1] <= cy <= own[3]):
                continue
        # A column rule on the window's edge is kept (its stored x may be a float step outside).
        dd = path_d(d, (-1e6, -1e6, 1e6, 1e6) if whole else (rect[0] - 0.01, rect[1] - 0.01, rect[2] + 0.01, rect[3] + 0.01), conv)
        if not dd:
            continue
        w = d["w"] if d["stroke"] else 0
        fill = d["fill"] or ""
        key = (dd, round(w, 3), fill, str(d["dash"]))
        if key in seen:
            continue
        seen.add(key)
        balloon = d["fill"] == "#ffffff" and 5 < bw < 13 and abs(bw - bh) < 1  # a key circle on the device stays
        for dv in devices:
            if not balloon and inside(d["bbox"], dv["rect"]):
                tag = f"device:{dv['part']}"
        for t in tags:
            if not t.get("textOnly") and inside(d["bbox"], t["rect"]) and (not t.get("dashed") or d["dash"]):
                tag = t["tag"]
        item = ["p", dd, round(w, 3), fill]
        extra = {}
        if d["stroke"] and d["stroke"] != "#000000":
            extra["sc"] = d["stroke"]
        if d["dash"]:
            extra["dash"] = d["dash"]
        if d["evenodd"]:
            extra["eo"] = 1
        if tag:
            extra["tag"] = tag
        if extra:
            item.append(extra)
        items.append((d["seq"], item))
    binds = cfg.get("bind", []) + BINDS.get(name, [])
    used = set()
    title = None
    for t in texts(page, own):
        if any(r[0] <= t["x"] <= r[2] and r[1] <= t["y"] <= r[3] for r in drops):
            report["dropped"] += 1
            continue
        x, y = conv(t["x"], t["y"])
        face = t["fam"] + ("|b" if t["bold"] else "") + ("|i" if t["italic"] else "")
        item = ["t", x, y, t["s"], t["size"], face, t["rot"], round(t["adv"] / 72, 4)]
        extra = {}
        if t["y"] - rect[1] < 30 and t["size"] >= 7.9 and t["bold"] or (cfg.get("titleLines") and t["s"] in cfg["titleLines"]):
            extra["tag"] = "title"
            title = title or (x, y)
        for k, b in enumerate(binds):
            for li, line in enumerate(b["lines"]):
                if (k, li) not in used and line[0] == t["s"] and abs(line[1] - x) < 0.002 and abs(line[2] - y) < 0.002:
                    used.add((k, li))
                    extra["bind"] = [b["to"], li]
                    break
            if "bind" in extra:
                break
        for tg in tags:
            r = tg["rect"]
            if tg.get("text") and r[0] <= t["x"] <= r[2] and r[1] <= t["y"] <= r[3]:
                extra["tag"] = tg["tag"]
        if extra:
            item.append(extra)
        items.append((t["seq"], item))
    report["used"] = used
    report["binds"] = binds
    # Paint order of rasters: MuPDF's bbox log index is the drawings' seqno.
    log = page.get_bboxlog()
    raw = [(k, pymupdf.Rect(i["bbox"]), i) for k, i in enumerate(page.get_image_info(xrefs=True))]
    by_seq = {d["seq"]: d for d in drawings(page, rect)}
    M = page.rotation_matrix
    img_seq = {}
    for li, (kind, b) in enumerate(log):
        if kind != "fill-image":
            continue
        hit = next(((k, info) for k, r, info in raw if abs(r.x0 - b[0]) < 0.05 and abs(r.y0 - b[1]) < 0.05 and abs(r.x1 - b[2]) < 0.05 and abs(r.y1 - b[3]) < 0.05), None)
        if not hit:
            continue
        k, info = hit
        img_seq.setdefault(k, li)
        disp = pymupdf.Rect(b) * M
        if max(disp.width, disp.height) > 12 or li + 1 not in by_seq:
            continue
        # A pattern cell: hatch the outline stroked next.
        outline = by_seq[li + 1]
        m = pymupdf.Matrix(*info["transform"]) * M
        data = None
        if not info["xref"]:  # inline image: its bytes come with the page's image blocks
            for blk in page.get_text("dict", flags=pymupdf.TEXT_PRESERVE_IMAGES)["blocks"]:
                if blk["type"] == 1 and pymupdf.Rect(blk["bbox"]).intersects(pymupdf.Rect(b)) and abs(blk["bbox"][0] - b[0]) < 0.1 and abs(blk["bbox"][1] - b[1]) < 0.1:
                    data = blk["image"]
                    break
            if data is None:
                print(f"  ! {name}: pattern cell at {[round(v, 1) for v in disp]} has no image data")
                continue
        marks = to_cell(tile_marks(doc, info["xref"], data), m, tuple(disp))
        lines, dots = hatch(marks, (disp.x0, disp.y0, disp.width, disp.height), flatten(outline["segs"]))
        gray = lambda g: "#" + f"{g:02x}" * 3
        if cfg.get("opaqueHatch"):
            # His pattern cell is an opaque picture: its white hides what was drawn under the hatched area.
            back = "".join("M" + "L".join(f"{fmt(px)} {fmt(py)}" for px, py in (conv(*q) for q in ring)) + "Z" for ring in flatten(outline["segs"]))
            items.append((li - 0.01, ["p", back, 0, "#ffffff", {"eo": 1, "tag": "hatchBack"}]))
        by_w = {}
        for a, b2, w, g in lines:
            pa, pb = conv(*a), conv(*b2)
            by_w.setdefault((round(w, 2), g), []).append(f"M{fmt(pa[0])} {fmt(pa[1])}L{fmt(pb[0])} {fmt(pb[1])}")
        for (w, g), segs in by_w.items():
            items.append((li, ["p", "".join(segs), w, "", {"tag": "hatch", **({"sc": gray(g)} if g > 40 else {})}]))
        by_g = {}
        for cx, cy, r, g in dots:
            c, rr = conv(cx, cy), r / 72
            by_g.setdefault(g, []).append(f"M{fmt(c[0] - rr)} {fmt(c[1] - rr)}L{fmt(c[0] + rr)} {fmt(c[1] - rr)}L{fmt(c[0] + rr)} {fmt(c[1] + rr)}L{fmt(c[0] - rr)} {fmt(c[1] + rr)}Z")
        for g, dd in by_g.items():
            items.append((li, ["p", "".join(dd), 0, gray(g), {"tag": "hatch"}]))
        report["patterns"] = report.get("patterns", 0) + 1
    art, masks, traced, fills = [], [], {}, {}
    imgs = {im["k"]: im for im in images(page, rect)}
    # An `img` may be a raster under 8 pt (Galaxy's gang box plate, O1's sensor in its ceiling hole).
    small = {im["k"]: im for im in images(page, rect, 0)}
    for a in cfg.get("art", []):
        im = (imgs.pop(a["img"], None) or small[a["img"]]) if "img" in a else None
        # "rect" with "img": the art box is that rect, not the raster's ink bounds (one picture of several parts).
        box = tuple(a["rect"]) if "rect" in a else ink_box(doc, im, page)
        bx, by = conv(box[0], box[1])
        n = len(art)
        art.append({"part": a["part"], "box": [bx, by, round((box[2] - box[0]) / 72, 4), round((box[3] - box[1]) / 72, 4)], "rot": a.get("rot", 0), "hug": a.get("hug", "center"), "from": "raster" if im else "vector", **({"tag": a["tag"]} if a.get("tag") else {}), **({"use": a["use"]} if a.get("use") else {})})
        if im:
            # Schneider's raster is opaque: its white hides what was drawn before it inside its quad.
            q = pymupdf.Rect(0, 0, 1, 1).quad * (pymupdf.Matrix(*im["transform"]) * M)
            pts = [conv(p.x, p.y) for p in (q.ul, q.ur, q.lr, q.ll)]
            mask = "M" + "L".join(f"{fmt(x)} {fmt(y)}" for x, y in pts) + "Z"
            seq = img_seq.get(im["k"], 10**9)
            if not has_smask(doc, im["xref"]):  # a soft-masked picture hides nothing outside its shape
                items.append((seq, ["p", mask, 0, "#ffffff", {"tag": "artMask"}]))
            masks.append((n, seq, (min(p[0] for p in pts), min(p[1] for p in pts), max(p[0] for p in pts), max(p[1] for p in pts))))
            if a.get("trace") == "fill":
                # His small picture as filled vector regions per gray band (same outline, size and shading).
                art[-1]["from"] = "vector"
                fills[n] = True
                traced[n] = [["p", "".join("M" + "L".join(f"{fmt(x)} {fmt(y)}" for x, y in (conv(p.x, p.y) for p in poly)) + "Z" for poly in polys), 0, fill, {"eo": 1, "tag": f"device:{a['part']}"}]
                             for polys, fill in posterize(doc, im["xref"], pymupdf.Matrix(*im["transform"]) * M)]
            elif a.get("trace"):
                # No maker vector drawing: Schneider's picture traced to line work, kept unless the part is swapped.
                art[-1]["from"] = "vector"
                solid = [] if a.get("fillDark") else None
                polys = trace(doc, im["xref"], pymupdf.Matrix(*im["transform"]) * M, dark=a.get("dark", 150), inner=a.get("inner", True), filled=solid, skeleton=a.get("skeleton", False))
                path = lambda ps, z="": "".join("M" + "L".join(f"{fmt(x)} {fmt(y)}" for x, y in (conv(p.x, p.y) for p in poly)) + z for poly in ps)
                traced[n] = [["p", path(polys), a.get("w", 0.3), "", {"tag": f"device:{a['part']}"}]]
                if solid:
                    traced[n].append(["p", path(solid, "Z"), 0, "#000000", {"tag": f"device:{a['part']}"}])
        else:
            seqs = [s for s, it in items if it[0] == "p" and len(it) > 4 and it[4].get("tag") == f"device:{a['part']}"]
            items.append(((min(seqs) - 0.5) if seqs else 10**9, ["a", n]))
    # Art goes over every raster mask it overlaps (Schneider's pictures overlap; their white must not hide the next device's art).
    # `under`: the art keeps its own picture's place, so a later picture's white hides it where his does (a camera under its pendant kit).
    for n, seq, b in masks:
        top = seq if cfg["art"][n].get("under") else max(s2 for _, s2, c in masks if c[0] < b[2] and b[0] < c[2] and c[1] < b[3] and b[1] < c[3])
        items.append((max(seq, top) + 0.5, ["a", n]))
        # A filled picture keeps his paint order: a later raster's white still hides it, as on his sheet.
        at = seq if fills.get(n) else max(seq, top)
        for j, tp in enumerate(traced.get(n, [])):
            items.append((at + 0.6 + j * 0.01, tp))
    for k in imgs:
        print(f"  ! {name}: image {k} at {[round(v, 1) for v in imgs[k]['bbox']]} not mapped to art")
    if raw_items:
        return items, report
    if cfg.get("notes"):
        # The sheet's numbered "Notes:" column (550 Madison), set right of the column so "See Note 2" resolves.
        nr = cfg["notes"]
        sub = {"pdf": cfg["pdf"], "page": cfg["page"], "rect": nr, "bind": report["binds"], "tags": [{"rect": list(nr), "tag": "sheetNotes", "text": True, "textOnly": True}]}
        extra, rep2 = lift(name + "#notes", sub, pdf_dir, ox=round(W / 72, 4), raw_items=True)
        items += extra
        report["used"] |= rep2["used"]
        W += nr[2] - nr[0]
    for k, b in enumerate(report["binds"]):
        for li, line in enumerate(b["lines"]):
            if (k, li) not in report["used"]:
                raise SystemExit(f"{name}: bind line not found: {line!r}")
    for mv in cfg.get("keyMoves", []):
        # A key circle moved onto a swapped part (the part is drawn where Schneider's was not): every path and word
        # wholly inside `rect` (column inches) moves by `d`, so the circle points at the part it names, as his does.
        hit = [it for _, it in items if it[0] in ("p", "t") and _inside(_bbox(it), mv["rect"])]
        if not hit:
            raise SystemExit(f"{name}: keyMoves rect {mv['rect']} holds nothing")
        for it in hit:
            _shift(it, *mv["d"])
    items.sort(key=lambda it: it[0])
    return {
        "id": name,
        "source": f"{SOURCES[cfg['pdf']]}, page {cfg['page']}, column {[round(v, 1) for v in rect]} pt",
        "size": [round(W / 72, 4), round(H / 72, 4)],
        "title": list(title) if title else None,
        "art": art,
        "items": [it for _, it in items],
    }, report


_NUM = re.compile(r"-?\d+(?:\.\d+)?")


def _bbox(it):
    if it[0] == "t":
        return (it[1], it[2], it[1], it[2])
    v = [float(n) for n in _NUM.findall(it[1])]
    return (min(v[0::2]), min(v[1::2]), max(v[0::2]), max(v[1::2]))


def _inside(b, r):
    return b[0] >= r[0] and b[1] >= r[1] and b[2] <= r[2] and b[3] <= r[3]


def _shift(it, dx, dy):
    if it[0] == "t":
        it[1], it[2] = round(it[1] + dx, 4), round(it[2] + dy, 4)
        return
    k = iter(range(10**9))
    it[1] = _NUM.sub(lambda m: fmt(float(m.group()) + (dx if next(k) % 2 == 0 else dy)), it[1])


def write_ts(name, scene):
    ident = "SCENE_" + name.upper().replace("-", "_")
    lines = [
        "/* Generated by scripts/typical-gen/lift-scene.py from Schneider's vector PDF. Do not edit. */",
        'import type { Scene } from "./types.ts";',
        "",
        f"export const {ident}: Scene = {{",
        f"  id: {json.dumps(scene['id'])},",
        f"  source: {json.dumps(scene['source'])},",
        f"  size: {json.dumps(scene['size'])},",
        f"  title: {json.dumps(scene['title'])},",
        f"  art: {json.dumps(scene['art'])},",
        "  items: [",
    ]
    lines += [f"    {json.dumps(it, ensure_ascii=False)}," for it in scene["items"]]
    lines += ["  ],", "};", ""]
    with open(os.path.join(OUT, f"{name}.ts"), "w") as f:
        f.write("\n".join(lines))


def main():
    pdf_dir = os.environ.get("SCHNEIDER_DIR")
    if not pdf_dir:
        raise SystemExit("Set SCHNEIDER_DIR to the references/schneider folder")
    cfgs = {}
    for f in sorted(glob.glob(os.path.join(os.path.dirname(__file__), "scene-regions", "*.json"))):
        if not f.endswith("binds.json"):
            cfgs.update(json.load(open(f)))
    want = sys.argv[1:] or list(cfgs)
    bf = os.path.join(os.path.dirname(__file__), "scene-regions", "binds.json")
    if os.path.exists(bf):
        BINDS.update(json.load(open(bf)))
    os.makedirs(OUT, exist_ok=True)
    for name in want:
        scene, rep = lift(name, cfgs[name], pdf_dir)
        write_ts(name, scene)
        print(f"{name}: {len(scene['items'])} items, {len(scene['art'])} art, clouds {rep['clouds']}, dropped {rep['dropped']}, patterns {rep.get('patterns', 0)}")


if __name__ == "__main__":
    main()
