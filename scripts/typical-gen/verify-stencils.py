"""Check each product stencil against its source, at the same scale.

    python3 scripts/typical-gen/extract-products.py <dir> --manifest <m.json>
    python3 scripts/typical-gen/verify-stencils.py <dir> <m.json> <out dir> [id-prefix ...]

For every view, renders three panels at one scale (PX px per inch): the
maker's drawing (the view's box on the PDF page, or for a drawn stencil the
photo/drawing named in its "ref"), the stencil, and the stencil in red over
the source in gray. It also scores the overlap of the two filled silhouettes
(IoU) and counts stray marks (products_vector.stray_marks). Writes
<out>/<maker>-<id>.png and <out>/verify.json; the findings, read off those
images, go in docs/ui/build-v3/stencils/VERIFY.md.
"""
import json
import sys
from pathlib import Path

import numpy as np
import cv2
import pymupdf
from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).resolve().parent))
from products_trace import render_rgb, silhouette  # noqa: E402
from products_vector import stray_marks  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
LIB = ROOT / "src/document/typical-gen/symbols/products"
PX = int(__import__("os").environ.get("STENCIL_PX", "40"))


def load_stencils():
    out = []
    for f in sorted(LIB.glob("*/*.ts")):
        if f.name == "index.ts":
            continue
        t = f.read_text()
        out.append(json.loads(t[t.index("= ") + 2:t.rindex(";\nexport")]))
    return out


def flatten(segs, s, ox=0, oy=0):
    """Segments to polylines in pixels."""
    lines, cur, last = [], None, (0, 0)
    for g in segs:
        if g[0] == "M":
            cur = [(ox + g[1] * s, oy + g[2] * s)]
            lines.append(cur)
        elif g[0] == "L":
            cur.append((ox + g[1] * s, oy + g[2] * s))
        elif g[0] == "C":
            p0 = cur[-1]
            p1, p2, p3 = [(ox + g[i] * s, oy + g[i + 1] * s) for i in (1, 3, 5)]
            n = max(10, int((abs(p1[0] - p0[0]) + abs(p2[0] - p1[0]) + abs(p3[0] - p2[0])
                             + abs(p1[1] - p0[1]) + abs(p2[1] - p1[1]) + abs(p3[1] - p2[1])) / 3))
            for t in np.linspace(1 / n, 1, n):  # fine enough that a big arc does not show chords
                u = 1 - t
                cur.append((u**3 * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t**3 * p3[0],
                            u**3 * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t**3 * p3[1]))
        elif g[0] == "Z" and cur:
            cur.append(cur[0])
        last = cur[-1] if cur else last
    return lines


def dashed(ln, on=5.0, off=3.0):
    """A polyline cut into dashes (pixels), so a hidden line reads dashed on the sheet."""
    out, cur, pos = [], [ln[0]], 0.0
    for a, b in zip(ln, ln[1:]):
        seg = float(np.hypot(b[0] - a[0], b[1] - a[1]))
        t = 0.0
        while t < seg:
            phase = pos % (on + off)
            step = min(seg - t, (on - phase) if phase < on else (on + off - phase))
            t += step
            pos += step
            q = (a[0] + (b[0] - a[0]) * t / seg, a[1] + (b[1] - a[1]) * t / seg)
            if phase < on:
                cur.append(q)
                if pos % (on + off) >= on - 1e-9 or abs(pos % (on + off)) < 1e-9:
                    out.append(cur)
                    cur = []
            else:
                cur = [q]
    if len(cur) > 1:
        out.append(cur)
    return [c for c in out if len(c) > 1]


def draw_view(view, w, h, color=(0, 0, 0), base=None):
    im = base.copy() if base is not None else Image.new("RGB", (w, h), "white")
    d = ImageDraw.Draw(im)
    for p in view["prims"]:
        for ln in flatten(p["segs"], PX, 2, 2):
            if len(ln) > 1:
                for piece in (dashed(ln) if p.get("dash") else [ln]):
                    d.line(piece, fill=color, width=2 if p["w"] >= 0.3 else 1)
    return im


def source_image(src, m, w, h):
    doc = pymupdf.open(src / m["file"])
    page = doc[m["page"] - 1]
    box = pymupdf.Rect(m["box"])
    z = PX * m["k"]
    im = Image.fromarray(render_rgb(page, box, z))
    if not m.get("ref") or m.get("stretch"):  # a photo keeps its proportions unless fitted to both sizes
        im = im.resize((max(1, round(m["size"][0] * PX)), max(1, round(m["size"][1] * PX))), Image.LANCZOS)
    if m.get("flipX"):
        im = im.transpose(Image.FLIP_LEFT_RIGHT)
    if m.get("flipY"):
        im = im.transpose(Image.FLIP_TOP_BOTTOM)
    canvas = Image.new("RGB", (w, h), "white")
    canvas.paste(im, (2, 2))
    return canvas


def fill_mask(im, thresh=200):
    g = np.asarray(im.convert("L"))
    return silhouette(g < thresh, 3)


def main():
    src, man, out = Path(sys.argv[1]), json.loads(Path(sys.argv[2]).read_text()), Path(sys.argv[3])
    only = sys.argv[4:]
    out.mkdir(parents=True, exist_ok=True)
    report = {}
    for st in load_stencils():
        if only and not any(st["id"].startswith(o) for o in only):
            continue
        rows = []
        for name, v in st["views"].items():
            w, h = int(v["size"][0] * PX) + 5, int(v["size"][1] * PX) + 5
            sten = draw_view(v, w, h)
            m = man.get(f"{st['id']}/{name}")
            srcim = source_image(src / st["id"].split("/")[0], m, w, h) if m and m.get("box") else None
            iou = None
            if srcim is not None:
                a, b = fill_mask(srcim, 235), fill_mask(sten)
                iou = round(float((a & b).sum() / max(1, (a | b).sum())), 3)
                over = draw_view(v, w, h, (220, 0, 0), Image.blend(srcim, Image.new("RGB", (w, h), "white"), 0.55))
            else:
                srcim = Image.new("RGB", (w, h), (235, 235, 235))
                over = sten
            stray = len(stray_marks(v))
            report[f"{st['id']}/{name}"] = {"iou": iou, "stray": stray, "size": v["size"]}
            rows.append((name, [srcim, sten, over], iou, stray))
        W = sum(max(r[1][0].width for r in rows) for _ in [0]) * 3 + 40
        H = sum(r[1][0].height + 22 for r in rows) + 10
        sheet = Image.new("RGB", (max(W, 300), H), (245, 245, 245))
        d = ImageDraw.Draw(sheet)
        y = 5
        for name, ims, iou, stray in rows:
            d.text((5, y), f"{st['id']} {name}  source | stencil | overlay   IoU {iou}  stray {stray}", fill=(0, 0, 0))
            x = 5
            for im in ims:
                sheet.paste(im, (x, y + 14))
                x += im.width + 10
            y += ims[0].height + 22
        sheet.save(out / (st["id"].replace("/", "-") + ".png"))
    (out / "verify.json").write_text(json.dumps(report, indent=1))
    print(f"{len(report)} views checked -> {out}")


if __name__ == "__main__":
    main()
