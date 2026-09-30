"""Interim picture typicals: crops of Schneider's Rock Center details.

Typicals decisions, follow-up round: until generated typicals are good enough, a
Typical may use a crop of the matching Schneider detail as its drawing. This
renders Door Type A1 (SE-011 page 81) and Camera Type N1 (page 95) with
PyMuPDF, keeps the drawn views and the wiring diagram, whites out the keyed
list (Plot prints that list from the Typical's own parts), stacks the two
pieces, and writes a JPEG plus the TypeScript seed module the app and the demo
job read.

Usage: python3 scripts/typicals/crop-schneider.py "<path to SE-011 ... .pdf>"
"""
import base64
import io
import sys
from pathlib import Path

import pymupdf
from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
DPI = 150
MAX_W = 720

# (page, top clip, white-outs in the top clip, bottom clip), in PDF points.
CROPS = {
    "a1": (81, (56, 40, 335, 182), [(248, 84, 335, 142)], (56, 258, 335, 768)),
    "n1": (95, (60, 40, 572, 160), [], (165, 258, 412, 766)),
}


def render(page, clip):
    pix = page.get_pixmap(dpi=DPI, clip=pymupdf.Rect(*clip))
    return Image.open(io.BytesIO(pix.tobytes("png"))).convert("RGB")


def crop(doc, name):
    page_no, top_clip, whites, bottom_clip = CROPS[name]
    page = doc[page_no - 1]
    top = render(page, top_clip)
    draw = ImageDraw.Draw(top)
    k = DPI / 72
    for x0, y0, x1, y1 in whites:
        draw.rectangle([(x0 - top_clip[0]) * k, (y0 - top_clip[1]) * k, (x1 - top_clip[0]) * k, (y1 - top_clip[1]) * k], fill="white")
    bottom = render(page, bottom_clip)
    width = max(top.width, bottom.width)
    out = Image.new("RGB", (width, top.height + bottom.height), "white")
    out.paste(top, ((width - top.width) // 2, 0))
    out.paste(bottom, ((width - bottom.width) // 2, top.height))
    if out.width > MAX_W:
        out = out.resize((MAX_W, round(out.height * MAX_W / out.width)), Image.LANCZOS)
    buf = io.BytesIO()
    out.save(buf, "JPEG", quality=72, optimize=True)
    (HERE / f"se011-{name}.jpg").write_bytes(buf.getvalue())
    return out.width, out.height, base64.b64encode(buf.getvalue()).decode("ascii"), page_no


def main():
    doc = pymupdf.open(sys.argv[1])
    lines = [
        "/**",
        " * Interim picture typicals (typicals decisions, follow-up round): crops of",
        " * Schneider's Rock Center details, written by scripts/typicals/crop-schneider.py.",
        " * Replaced by generated drawings (src/document/typical-gen/) once they compare well.",
        " */",
        'import type { TypicalImage } from "./typicals.ts";',
        "",
    ]
    for name in CROPS:
        w, h, b64, page_no = crop(doc, name)
        lines.append(f"export const SE011_{name.upper()}_IMAGE: TypicalImage = {{")
        lines.append('  kind: "image",')
        lines.append('  mimeType: "image/jpeg",')
        lines.append(f"  widthPx: {w},")
        lines.append(f"  heightPx: {h},")
        lines.append(f'  source: "SE-011 Rev2 p.{page_no}",')
        lines.append(f'  bytesBase64: "{b64}",')
        lines.append("};")
        lines.append("")
        print(name, w, h, len(b64))
    (ROOT / "src" / "document" / "typical-seed-images.ts").write_text("\n".join(lines))


if __name__ == "__main__":
    main()
