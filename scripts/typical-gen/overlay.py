"""Overlay sheets: Schneider's detail and Plot's, same scale, lined up on one anchor.

    python3 scripts/typical-gen/overlay.py <SE-011.pdf> <plan.json> <repo root>

For every region in plan.json (written by render.mjs from regions.mjs) this
renders the Schneider crop from the vector PDF, cuts the same-size window out
of Plot's PNG around the shared anchor, and saves one sheet with five panels:
Schneider | Plot | 50% overlay | red/blue overlay (red = Schneider only,
blue = Plot only, black = both) | difference (dark = mismatch).
"""
import json
import sys
from pathlib import Path

import pymupdf
from PIL import Image, ImageChops, ImageDraw, ImageOps

LABEL_H = 22


def schneider(doc, page, rect, dpi):
    pix = doc[page - 1].get_pixmap(dpi=dpi, clip=pymupdf.Rect(*rect), alpha=False)
    return Image.frombytes("RGB", (pix.width, pix.height), pix.samples)


def plot_window(png, anchor_px, rect, s_anchor, dpi, size):
    img = Image.open(png).convert("RGB")
    k = dpi / 72
    left = anchor_px[0] + (rect[0] - s_anchor[0]) * k
    top = anchor_px[1] + (rect[1] - s_anchor[1]) * k
    canvas = Image.new("RGB", size, "white")
    box = (round(left), round(top), round(left) + size[0], round(top) + size[1])
    canvas.paste(img.crop(box), (0, 0))
    return canvas


def panels(a, b):
    ga = ImageOps.grayscale(a)
    gb = ImageOps.grayscale(b)
    half = Image.blend(a, b, 0.5)
    inv_a = ImageOps.invert(ga)  # ink darkness 0..255
    inv_b = ImageOps.invert(gb)
    r = ImageOps.invert(inv_b)
    bch = ImageOps.invert(inv_a)
    g = ImageOps.invert(ImageChops.lighter(inv_a, inv_b))
    redblue = Image.merge("RGB", (r, g, bch))
    diff = ImageOps.invert(ImageChops.difference(ga, gb)).convert("RGB")
    return [("Schneider SE-011", a), ("Plot generated", b), ("50% overlay", half), ("red = Schneider, blue = Plot", redblue), ("difference", diff)]


def sheet(title, items):
    w, h = items[0][1].size
    gap = 10
    out = Image.new("RGB", (len(items) * (w + gap) + gap, h + LABEL_H + 26), (235, 235, 235))
    d = ImageDraw.Draw(out)
    d.text((gap, 4), title, fill="black")
    for i, (label, im) in enumerate(items):
        x = gap + i * (w + gap)
        d.text((x, 20), label, fill="black")
        out.paste(im, (x, 20 + LABEL_H))
    return out


def main() -> None:
    doc = pymupdf.open(sys.argv[1])
    plan = json.loads(Path(sys.argv[2]).read_text())
    root = Path(sys.argv[3])
    out_dir = Path(sys.argv[2]).parent
    for r in plan:
        a = schneider(doc, r["page"], r["rect"], r["dpi"])
        b = plot_window(root / r["png"], r["ourAnchorPx"], r["rect"], r["s"], r["dpi"], a.size)
        title = f"{r['name']}  (checklist item {r['item']}; SE-011 page {r['page']}, {r['dpi']} dpi, anchored on {r['ours']['tag']})"
        sheet(title, panels(a, b)).save(out_dir / f"{r['name']}.png")
        print(f"wrote overlay/{r['name']}.png")


if __name__ == "__main__":
    main()
