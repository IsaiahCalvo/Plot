"""Stencil views from vendor Visio stencils (extract-vendor.py): EMF art and Visio geometry to line work.

libvisio's vss2xhtml (open source) renders every master of a .vss/.vssx as SVG: Visio
geometry as paths, each EMF picture as an <image> placed where Visio puts it. Each EMF
goes through Inkscape (vendor_emf.emf_to_svg); its visible lines (vendor_clip) are
fitted into that image box, so groups, rack ears and pictures land where the maker drew them.
"""
import base64
import hashlib
import math
import re
import xml.etree.ElementTree as ET
from pathlib import Path

from products_clean import drop_inside, merge_doubles
from products_geom import _dp
from products_vector import clean_view
from vendor_clip import silhouette, visible
from vendor_contrast import render, seen
from vendor_emf import XLINK, emf_to_svg, svg_items
from vendor_logos import drop_logos
from vendor_seams import cut, seams
from vendor_text import text_boxes

SPECK = 0.09  # inches: bits smaller than this are LED glints and print as dots
THIN = 0.004  # inches: polyline thinning tolerance


def xhtml_pages(xhtml: Path):
    """The SVG documents vss2xhtml wrote, one per master, in master order."""
    text = xhtml.read_text(encoding="utf-8", errors="replace")
    return [ET.fromstring(d) for d in re.findall(r"<svg:svg .*?</svg:svg>", text, re.S)]


def page_units(root):
    """Paper inches per SVG unit."""
    return float(root.get("width").rstrip("in")) / float(root.get("viewBox").split()[2])


def _bbox(pts):
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    return min(xs), min(ys), max(xs), max(ys)


def _frame(root):
    def px(v):
        n = float(re.match(r"[\d.]+", v).group())
        return n * 96 / 25.4 if v.endswith("mm") else n
    return px(root.get("width")), px(root.get("height"))


def _is_frame(ln, fw, fh, tol):
    """A rectangle around the whole EMF page (its background), not line work."""
    if len(ln) > 6:
        return False
    a, b, c, d = _bbox(ln)
    return a < tol and b < tol and abs(c - fw) < tol * 4 and abs(d - fh) < tol * 4


def emf_image(cache: Path, stats, k=1.0, contrast=True, rel=None, boxes=None, logos=None, found=None, held=None):
    """on_image for svg_items: an EMF picture's visible lines, its art box fitted to the image box."""
    def on_image(el, m):
        data = base64.b64decode(el.get(XLINK).split(",", 1)[1])
        h = hashlib.sha1(data).hexdigest()[:16]
        emf = cache / "emf" / f"{h}.emf"
        if not emf.exists():
            emf.parent.mkdir(parents=True, exist_ok=True)
            emf.write_bytes(data)
        svg = emf_to_svg(emf, cache / "svg" / f"{h}.svg")
        root = ET.parse(svg).getroot()
        fw, fh = _frame(root)
        items, clips = svg_items(root)
        gone = []
        items = drop_logos(items, logos, found, gone=gone)  # makers' logos and wordmarks (vendor_logos.py)
        painted = []
        lines = visible(items, clips, 0.0008 * max(fw, fh), (fw, fh), painted)
        lines = [ln for ln in lines if not _is_frame(ln, fw, fh, 0.01 * max(fw, fh))]
        if not lines:
            return []
        a0, b0, a1, b1 = _bbox([p for ln in lines for p in ln])
        if gone:  # the art box is fitted as if the logo were still there, so nothing shifts
            a0, b0 = min(a0, min(g[0] for g in gone)), min(b0, min(g[1] for g in gone))
            a1, b1 = max(a1, max(g[2] for g in gone)), max(b1, max(g[3] for g in gone))
        x, y, w, hh = (float(el.get(a) or 0) for a in ("x", "y", "width", "height"))
        if contrast:  # keep what shows on Inkscape's render of the same picture
            pad = 0.01 * max(a1 - a0, b1 - b0)
            box = (a0 - pad, b0 - pad, a1 + pad, b1 + pad)
            px_w = int(min(4000, max(300, w * k * 100 * (box[2] - box[0]) / ((a1 - a0) or 1))))
            aspect = (box[3] - box[1]) / ((box[2] - box[0]) or 1)
            px_w = int(min(px_w, (30e6 / max(aspect, 1e-3)) ** 0.5))  # at most ~30 Mpx
            img = render(svg, box, cache / "png" / f"{h}-{px_w}-a.png", px_w)
            lines = seen(lines, img, box, **({"rel": rel} if rel else {})) or lines
        lines += silhouette(painted, 0.002 * max(fw, fh))  # the outer edge shows even white on white
        if a1 > a0 and b1 > b0 and hh:
            err = abs(math.log(((a1 - a0) / (b1 - b0)) / (w / hh)))
            stats.append(err)
            if err > 0.03:  # the art does not fill its picture box: place the EMF frame instead, as Visio does
                a0, b0, a1, b1 = 0.0, 0.0, fw, fh
        sx, sy = w / ((a1 - a0) or 1), hh / ((b1 - b0) or 1)
        if boxes is not None:  # where the picture sits on the page, to find joints between pictures
            cs = [(m.a * px + m.c * py + m.e, m.b * px + m.d * py + m.f) for px, py in ((x, y), (x + w, y + hh))]
            boxes.append((min(c[0] for c in cs), min(c[1] for c in cs), max(c[0] for c in cs), max(c[1] for c in cs)))
        out = []
        for ln in lines:
            pts = [(x + (p[0] - a0) * sx, y + (p[1] - b0) * sy) for p in ln]
            out.append([(m.a * px + m.c * py + m.e, m.b * px + m.d * py + m.f) for px, py in pts])
        if held is not None:  # page points where a dropped logo was, so the view keeps its extent
            for g in gone:
                for px, py in ((x + (g[0] - a0) * sx, y + (g[1] - b0) * sy), (x + (g[2] - a0) * sx, y + (g[3] - b0) * sy)):
                    held.append((m.a * px + m.c * py + m.e, m.b * px + m.d * py + m.f))
        return out
    return on_image


def _segs(lines):
    out = []
    for ln in lines:
        out.append(["M", ln[0][0], ln[0][1]])
        out += [["L", p[0], p[1]] for p in ln[1:]]
    return out


def master_view(root, cache: Path, scale=10.0, drop=None, speck=SPECK, merge=0.015, contrast=True, rel=None,
                text=True, logos=None, found=None):
    """A Plot view {size, prims} at full size (inches) from one vss2xhtml master page."""
    k = page_units(root) * scale
    stats, boxes, held, gone = [], [], [], []
    items, clips = svg_items(root, emf_image(cache, stats, k, contrast, rel, boxes, logos, found, held))
    items = drop_logos(items, logos, found, gone=gone)  # a logo drawn as Visio geometry on the page itself
    held += [(g[0], g[1]) for g in gone] + [(g[2], g[3]) for g in gone]
    lines = visible(items, clips, 0.002 / k)
    lines = cut(lines, seams(boxes, 0.03 / k), 0.03 / k)
    lines = [[(p[0] * k, p[1] * k) for p in ln] for ln in lines]
    if not lines:
        return None, stats
    x0, y0, x1, y1 = _bbox([p for ln in lines for p in ln] + [(p[0] * k, p[1] * k) for p in held])
    W, H = x1 - x0, y1 - y0
    heavy, light = [], []
    for ln in lines:
        ln = _dp([(round(p[0] - x0, 4), round(p[1] - y0, 4)) for p in ln], THIN)
        a, b, c, d = _bbox(ln)
        if max(c - a, d - b) < speck:
            continue
        (heavy if (c - a) >= 0.85 * W or (d - b) >= 0.85 * H else light).append(ln)
    prims = [{"t": "path", "segs": _segs(heavy), "w": 0.35}, {"t": "path", "segs": _segs(light), "w": 0.18}]
    view = {"size": [round(W, 3), round(H, 3)], "prims": [p for p in prims if p["segs"]]}
    if merge:  # doubled strokes (an edge and the silhouette over it) print once
        view, _ = merge_doubles(view, merge)
    if text:  # logos, model names, label text
        view, _ = drop_inside(view, text_boxes(view, **(text if isinstance(text, dict) else {})))
    if drop:
        view, _ = drop_inside(view, drop)
    view, _ = clean_view(view)
    view["prims"] = [p for p in view["prims"] if p["segs"]]
    return view, stats
