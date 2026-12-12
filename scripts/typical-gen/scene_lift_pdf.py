"""PDF reading half of the scene lift (lift-scene.py): every vector path, every
word and every raster box of one Schneider column, in displayed page points.

Rotated sheets (550 Madison, Columbia) store their content unrotated; every
point is mapped through page.rotation_matrix so it lands where the page shows it.
"""
import math

import pymupdf

R4 = lambda v: round(v, 4)


def fmt(v: float) -> str:
    s = f"{v:.4f}".rstrip("0").rstrip(".")
    return "0" if s in ("-0", "") else s


def clip_line(a, b, r):
    """Liang-Barsky: the part of segment a-b inside rect r (x0, y0, x1, y1), or None."""
    (x0, y0), (x1, y1) = a, b
    dx, dy = x1 - x0, y1 - y0
    t0, t1 = 0.0, 1.0
    for p, q in ((-dx, x0 - r[0]), (dx, r[2] - x0), (-dy, y0 - r[1]), (dy, r[3] - y0)):
        if abs(p) < 1e-12:
            if q < 0:
                return None
            continue
        t = q / p
        if p < 0:
            t0 = max(t0, t)
        else:
            t1 = min(t1, t)
        if t0 > t1:
            return None
    return (x0 + t0 * dx, y0 + t0 * dy), (x0 + t1 * dx, y0 + t1 * dy)


def color_hex(c):
    if c is None:
        return None
    return "#" + "".join(f"{round(v * 255):02x}" for v in c[:3])


def drawings(page, rect, eps=0.6):
    """Paths of the column as subpaths of displayed points: [{"kind", "pts"/"segs", style...}]."""
    M = page.rotation_matrix
    R = pymupdf.Rect(rect)
    big = (R.x0 - eps, R.y0 - eps, R.x1 + eps, R.y1 + eps)
    out = []
    # Paint order in MuPDF's bbox log numbering (the one text and images use):
    # each drawing takes its fill-path and/or stroke-path entries in turn.
    log = [(i, k) for i, (k, _) in enumerate(page.get_bboxlog()) if k in ("fill-path", "stroke-path")]
    all_d = sorted(page.get_drawings(), key=lambda d: d.get("seqno", 0))
    boxes = page.get_bboxlog()
    pos, order, last, missed = 0, {}, -1.0, 0
    for d in all_d:
        r, w = d["rect"], (d.get("width") or 0) / 2 + 0.8
        hit = None
        for j in range(pos, min(pos + 80, len(log))):
            b = boxes[log[j][0]][1]
            if abs(b[0] - r.x0) <= w and abs(b[1] - r.y0) <= w and abs(b[2] - r.x1) <= w and abs(b[3] - r.y1) <= w:
                hit = j
                break
        if hit is None:
            missed += 1
            order[id(d)] = last + 0.001
        else:
            order[id(d)] = log[hit][0]
            pos = hit + (2 if d["type"] == "fs" and hit + 1 < len(log) and log[hit + 1][1] == "stroke-path" else 1)
        last = order[id(d)]
    if missed:
        print(f"  ! paint order: {missed} of {len(all_d)} paths not found in the log (kept after their neighbor)")
    for d in all_d:
        d["seqno"] = order[id(d)]
        bb = d["rect"] * M
        if bb.x1 < big[0] or bb.x0 > big[2] or bb.y1 < big[1] or bb.y0 > big[3]:
            continue
        segs = []  # list of (op, points) in displayed coords
        for it in d["items"]:
            op = it[0]
            if op == "l":
                segs.append(("l", [it[1] * M, it[2] * M]))
            elif op == "c":
                segs.append(("c", [it[1] * M, it[2] * M, it[3] * M, it[4] * M]))
            elif op == "re":
                q = it[1].quad * M
                segs.append(("poly", [q.ul, q.ur, q.lr, q.ll]))
            elif op == "qu":
                # The path's own corner order (ul, ll, lr, ur; checked on 550 Madison's dashed boxes), so a dash
                # pattern starts where Schneider's does.
                q = it[1] * M
                segs.append(("poly", [q.ul, q.ll, q.lr, q.ur]))
        dash = None
        ds = d.get("dashes")
        if ds and ds.strip().startswith("[") and ds.strip()[1:].split("]")[0].strip():
            dash = [float(v) for v in ds.strip()[1:].split("]")[0].split()]
        out.append({
            "seq": d.get("seqno", 0),
            "type": d["type"],
            "w": d.get("width") or 0,
            "stroke": color_hex(d.get("color")) if "s" in d["type"] else None,
            "fill": color_hex(d.get("fill")) if "f" in d["type"] else None,
            "evenodd": bool(d.get("even_odd")),
            "close": bool(d.get("closePath")),
            "dash": dash,
            "segs": segs,
            "bbox": tuple(bb),
        })
    return out


def images(page, rect, least=8):
    """Raster boxes in the column: displayed bbox, ink bbox (non-white pixels), angle."""
    M = page.rotation_matrix
    R = pymupdf.Rect(rect)
    out = []
    for k, info in enumerate(page.get_image_info(xrefs=True)):
        bb = pymupdf.Rect(info["bbox"]) * M
        if not bb.intersects(R) or bb.width < least or bb.height < least:
            continue
        out.append({"k": k, "bbox": tuple(bb), "xref": info["xref"], "transform": tuple(info["transform"]), "size": (info["width"], info["height"])})
    return out


def ink_box(doc, img, page):
    """The image's non-white pixels mapped to displayed page points."""
    import numpy as np
    pix = pymupdf.Pixmap(doc, img["xref"])
    if pix.n - pix.alpha >= 3 or pix.n > 1:
        pix = pymupdf.Pixmap(pymupdf.csRGB, pix) if pix.colorspace and pix.colorspace.n != 3 else pix
    a = np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height, pix.width, pix.n)
    gray = a[:, :, :3].mean(axis=2) if pix.n >= 3 else a[:, :, 0]
    from scene_lift_trace import has_smask, raster
    if has_smask(doc, img["xref"]):
        gray = raster(doc, img["xref"])  # the shape is in the soft mask
    ys, xs = np.nonzero(gray < 235)
    if not len(xs):
        return img["bbox"]
    W, H = pix.width, pix.height
    m = pymupdf.Matrix(*img["transform"]) * page.rotation_matrix
    pts = [pymupdf.Point(u / W, v / H) * m for u in (xs.min(), xs.max() + 1) for v in (ys.min(), ys.max() + 1)]
    r = pymupdf.Rect(min(p.x for p in pts), min(p.y for p in pts), max(p.x for p in pts), max(p.y for p in pts))
    return tuple(r & pymupdf.Rect(img["bbox"]))


def face_of(font: str):
    f = font.split("+")[-1]
    low = f.lower()
    bold = "bold" in low
    italic = "italic" in low or "oblique" in low
    if low.startswith("calibri"):
        fam = "calibri"
    elif low.startswith("arial") or low.startswith("helvetica"):
        fam = "arial"
    elif low.startswith("verdana"):
        fam = "verdana"
    else:
        fam = "arial"
        print(f"  ! unknown font {f}, set as arial")
    return fam, bold, italic


def texts(page, rect):
    """Spans in the column: displayed origin, rotation, face, size, advance width; stacked copies dropped."""
    M = page.rotation_matrix
    lin = pymupdf.Matrix(M.a, M.b, M.c, M.d, 0, 0)
    R = pymupdf.Rect(rect)
    seq = {}
    for tr in page.get_texttrace():
        if tr["chars"]:
            o = tr["chars"][0][2]
            seq[(round(o[0], 1), round(o[1], 1))] = tr["seqno"]
    out, seen = [], set()
    raw = page.get_text("rawdict", flags=pymupdf.TEXT_PRESERVE_WHITESPACE | pymupdf.TEXT_PRESERVE_LIGATURES)
    for b in raw["blocks"]:
        for line in b.get("lines", []):
            dx, dy = line["dir"]
            dd = pymupdf.Point(dx, dy) * lin
            rot = math.degrees(math.atan2(dd.y, dd.x))
            for s in line["spans"]:
                chars = [c for c in s["chars"]]
                while chars and chars[-1]["c"].isspace():
                    chars.pop()
                while chars and chars[0]["c"].isspace():
                    chars.pop(0)
                if not chars:
                    continue
                txt = "".join(c["c"] for c in chars)
                o = pymupdf.Point(chars[0]["origin"]) * M
                if not R.contains(pymupdf.Point(chars[len(chars) // 2]["origin"]) * M):  # a run belongs to the column holding its middle
                    continue
                last = chars[-1]
                b0, b1 = pymupdf.Point(chars[0]["origin"]), pymupdf.Point(last["origin"])
                adv = math.hypot(b1.x - b0.x, b1.y - b0.y) + (pymupdf.Rect(last["bbox"]).width if abs(dy) < 0.5 else pymupdf.Rect(last["bbox"]).height)
                fam, bold, italic = face_of(s["font"])
                key = (txt, round(o.x, 1), round(o.y, 1), round(s["size"], 2))
                if key in seen:
                    continue
                seen.add(key)
                sq = seq.get((round(chars[0]["origin"][0], 1), round(chars[0]["origin"][1], 1)), 10**9)
                out.append({"seq": sq, "s": txt, "x": o.x, "y": o.y, "rot": round(rot, 2), "size": round(s["size"], 3), "fam": fam, "bold": bold, "italic": italic, "adv": adv, "color": s.get("color", 0)})
    return out
