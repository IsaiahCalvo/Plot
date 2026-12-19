"""Side-by-side check of a vendor look (extract-vendor.py --check): the maker's master as Visio
places it (each EMF rendered by Inkscape) next to Plot's line work, both at 40 px per inch."""
import base64
import copy
import hashlib
import subprocess
import xml.etree.ElementTree as ET
from pathlib import Path

from PIL import Image

from vendor_build import page_units
from vendor_emf import XLINK

PPI = 40


def _src_png(root, cache: Path, scale, out: Path):
    root = copy.deepcopy(root)
    for el in root.iter():
        href = el.get(XLINK) or ""
        if not href.startswith("data:image/emf"):
            continue
        data = base64.b64decode(href.split(",", 1)[1])
        h = hashlib.sha1(data).hexdigest()[:16]
        emf = cache / "emf" / f"{h}.emf"
        if not emf.exists():
            emf.parent.mkdir(parents=True, exist_ok=True)
            emf.write_bytes(data)
        png = cache / "png" / f"{h}-ref.png"
        if not png.exists():
            png.parent.mkdir(parents=True, exist_ok=True)
            subprocess.run(["inkscape", str(emf), "--export-type=png", "--export-width=1600", "--export-area-drawing",
                            "-o", str(png)], capture_output=True)
        el.set(XLINK, "data:image/png;base64," + base64.b64encode(png.read_bytes()).decode())
        el.set("preserveAspectRatio", "none")
    k = page_units(root) * scale
    vb = [float(v) for v in root.get("viewBox").split()]
    root.set("width", f"{vb[2] * k * PPI:.0f}")
    root.set("height", f"{vb[3] * k * PPI:.0f}")
    svg = out.with_suffix(".src.svg")
    ET.register_namespace("", "http://www.w3.org/2000/svg")
    ET.register_namespace("xlink", "http://www.w3.org/1999/xlink")
    svg.write_bytes(ET.tostring(root))
    subprocess.run(["inkscape", str(svg), "--export-type=png", "--export-area-drawing", "--export-background=white",
                    "-o", str(out)], capture_output=True)
    svg.unlink()


def _view_png(view, out: Path):
    w, h = view["size"]
    body = []
    for p in view["prims"]:
        d = " ".join(s[0] + " " + " ".join(f"{v * PPI:.2f}" for v in s[1:]) for s in p["segs"])
        body.append(f'<path d="{d}" fill="none" stroke="#000" stroke-width="{1.3 if p["w"] > 0.3 else 0.6}"/>')
    svg = out.with_suffix(".svg")
    svg.write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="{w * PPI + 2:.0f}" height="{h * PPI + 2:.0f}">'
                   f'<rect width="100%" height="100%" fill="#fff"/><g transform="translate(1,1)">{"".join(body)}</g></svg>')
    subprocess.run(["inkscape", str(svg), "--export-type=png", "-o", str(out)], capture_output=True)
    svg.unlink()


def side_by_side(root, view, cache: Path, out: Path, scale=10):
    a_p, b_p = out.with_suffix(".a.png"), out.with_suffix(".b.png")
    _src_png(root, cache, scale, a_p)
    _view_png(view, b_p)
    a, b = Image.open(a_p).convert("RGB"), Image.open(b_p).convert("RGB")
    if a.width > 2 * a.height:
        sheet = Image.new("RGB", (max(a.width, b.width), a.height + b.height + 12), (220, 220, 220))
        sheet.paste(a, (0, 0))
        sheet.paste(b, (0, a.height + 12))
    else:
        sheet = Image.new("RGB", (a.width + b.width + 12, max(a.height, b.height)), (220, 220, 220))
        sheet.paste(a, (0, 0))
        sheet.paste(b, (a.width + 12, 0))
    sheet.save(out)
    a_p.unlink()
    b_p.unlink()
