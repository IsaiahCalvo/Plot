"""What a vendor Visio master's picture draws (extract-vendor.py).

Most vendor stencils (Aruba, Cisco, Panduit, Leviton, Fortinet) hold each view as an
EMF picture, not Visio geometry. Inkscape (open source) turns the EMF into SVG; this
module walks that SVG (or a vss2xhtml page) and lists what is drawn, in order, with
the clip path each piece sits under. vendor_clip.py turns that into visible lines.
"""
import re
import subprocess
import xml.etree.ElementTree as ET
from pathlib import Path

from svgelements import Arc, Close, CubicBezier, Line, Matrix, Move, Path as SvgPath, QuadraticBezier

SVG = "{http://www.w3.org/2000/svg}"
XLINK = "{http://www.w3.org/1999/xlink}href"
DRAWN = {"path", "rect", "circle", "ellipse", "polygon", "polyline", "line"}
SKIP = {"defs", "clipPath", "mask", "pattern", "linearGradient", "radialGradient", "metadata", "text", "title"}


def emf_to_svg(emf: Path, out: Path) -> Path:
    """Inkscape's own EMF import, written as plain SVG (cached)."""
    if not out.exists() or out.stat().st_mtime < emf.stat().st_mtime:
        out.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run(["inkscape", str(emf), "--export-type=svg", "--export-plain-svg", "-o", str(out)],
                       check=True, capture_output=True)
    return out


def _style(el):
    st = {}
    for part in (el.get("style") or "").split(";"):
        if ":" in part:
            k, v = part.split(":", 1)
            st[k.strip()] = v.strip()
    for k in ("fill", "stroke", "clip-path", "display", "fill-opacity", "stroke-opacity", "visibility"):
        if el.get(k) is not None:
            st[k] = el.get(k)
    return st


def _d(el):
    """An element's outline as an SVG path string (user units, before transforms)."""
    tag = el.tag.replace(SVG, "")
    f = lambda k: float(el.get(k) or 0)  # noqa: E731
    if tag == "path":
        return el.get("d") or ""
    if tag in ("rect", "image"):
        x, y, w, h = f("x"), f("y"), f("width"), f("height")
        return f"M{x},{y}H{x + w}V{y + h}H{x}Z"
    if tag in ("circle", "ellipse"):
        cx, cy = f("cx"), f("cy")
        rx = f("r") if tag == "circle" else f("rx")
        ry = f("r") if tag == "circle" else f("ry")
        return f"M{cx - rx},{cy}A{rx},{ry} 0 1 0 {cx + rx},{cy}A{rx},{ry} 0 1 0 {cx - rx},{cy}Z"
    if tag in ("polygon", "polyline"):
        pts = re.findall(r"-?[\d.]+(?:e-?\d+)?", el.get("points") or "")
        pairs = [f"{pts[i]},{pts[i + 1]}" for i in range(0, len(pts) - 1, 2)]
        return ("M" + "L".join(pairs) + ("Z" if tag == "polygon" else "")) if pairs else ""
    if tag == "line":
        return f"M{f('x1')},{f('y1')}L{f('x2')},{f('y2')}"
    return ""


def _segs(d, m):
    """Plot segments (M/L/C/Z) of a path string under matrix m."""
    out = []
    if not d.strip():
        return out
    p = SvgPath(d) * m
    p.reify()
    for s in p:
        if isinstance(s, Move):
            out.append(["M", s.end.x, s.end.y])
        elif isinstance(s, Close):
            out.append(["Z"])
        elif isinstance(s, Line):
            out.append(["L", s.end.x, s.end.y])
        elif isinstance(s, CubicBezier):
            out.append(["C", s.control1.x, s.control1.y, s.control2.x, s.control2.y, s.end.x, s.end.y])
        elif isinstance(s, QuadraticBezier):
            a, c, e = s.start, s.control, s.end
            out.append(["C", a.x + 2 / 3 * (c.x - a.x), a.y + 2 / 3 * (c.y - a.y),
                        e.x + 2 / 3 * (c.x - e.x), e.y + 2 / 3 * (c.y - e.y), e.x, e.y])
        elif isinstance(s, Arc):
            for cb in s.as_cubic_curves():
                out.append(["C", cb.control1.x, cb.control1.y, cb.control2.x, cb.control2.y, cb.end.x, cb.end.y])
    return out


def svg_items(svg, on_image=None):
    """What an SVG draws, in user units: (items, clips).

    items: dicts {kind: "stroke" | "fill" | "lines", segs | lines, clip, fill} in drawing
    order; clip is a key into clips (the clip path's segments) or None. `svg` is a path
    or a parsed root. on_image(el, matrix) returns finished polylines for an embedded EMF
    picture (vss2xhtml writes each master's EMF as an <image>)."""
    root = svg if isinstance(svg, ET.Element) else ET.parse(svg).getroot()
    defs = {c.get("id"): c for c in root.iter(f"{SVG}clipPath")}
    items, clips = [], {}

    def clip_key(ref, m):
        cid = re.sub(r"^url\(#|\)$", "", ref)
        if cid not in defs:
            return None
        key = (cid, tuple(round(v, 6) for v in (m.a, m.b, m.c, m.d, m.e, m.f)))
        if key not in clips:
            c = defs[cid]
            mc = Matrix(c.get("transform") or "") * m
            clips[key] = [s for ch in c if ch.tag.replace(SVG, "") in DRAWN
                          for s in _segs(_d(ch), Matrix(ch.get("transform") or "") * mc)]
        return key

    def walk(el, m, clip):
        tag = el.tag.replace(SVG, "")
        if tag in SKIP:
            return
        st = _style(el)
        if st.get("display") == "none" or st.get("visibility") == "hidden":
            return
        m = Matrix(el.get("transform") or "") * m
        if st.get("clip-path") and st["clip-path"] != "none":
            clip = clip_key(st["clip-path"], m) or clip
        if tag == "image":
            if on_image and (el.get(XLINK) or "").startswith("data:image/emf"):
                items.append({"kind": "lines", "lines": on_image(el, m), "clip": None})
            elif clip:  # a pasted picture inside a clip: the clip's shape is what shows
                items.append({"kind": "fill", "segs": [], "clip": clip, "fill": "image"})
        elif tag in DRAWN:
            fill = st.get("fill", "black")
            segs = _segs(_d(el), m)
            if fill != "none" and st.get("fill-opacity") != "0":  # SVG paints the fill, then the stroke
                alpha = float(st.get("fill-opacity") or 1) * float(st.get("opacity") or 1)
                items.append({"kind": "fill", "segs": segs, "clip": clip, "fill": fill, "alpha": alpha})
            if st.get("stroke", "none") != "none" and st.get("stroke-opacity") != "0":
                items.append({"kind": "stroke", "segs": segs, "clip": clip})
        for ch in el:
            walk(ch, m, clip)

    walk(root, Matrix(), None)
    return items, clips
