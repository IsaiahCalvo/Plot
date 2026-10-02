"""Second half of scene-check.mjs: Schneider's column at the same dpi, then per region
<name>-side.png (Schneider | Plot), <name>-overlay.png (red = Schneider only,
blue = Plot only, black = both), <name>-diff.png, and a mismatch figure:
the share of inked pixels (either side) that differ by more than half
after a 1 px tolerance. Prints one line per region.
"""
import json
import os
import sys

import numpy as np
import pymupdf
from PIL import Image, ImageFilter, ImageOps

sys.path.insert(0, os.path.dirname(__file__))
PDFS = {
    "rc": "Rockefeller Center Hotel/SE-011 Security Shop Drawing Rev2 - 05.06.25 - 99 pages.pdf",
    "550": "550 Madison/550 Madison - Security Shop Drawing Submittal Rev2 - 2021-04-28 - 77 pages.pdf",
    "col": "Columbia University/Columbia Site O - Security Shop Drawings Rev4 - 2024-03-01 - 68 pages.pdf",
    "gx": "Project Galaxy - 310 Hudson/Galaxy Core and Shell - Combined Rev3 - 2023-04-26 - 158 pages.pdf",
}


def main():
    plan = json.load(open(sys.argv[1]))
    out = sys.argv[2]
    dpi = plan["dpi"]
    pdf_dir = os.environ["SCHNEIDER_DIR"]
    docs = {}
    for r in plan["regions"]:
        doc = docs.setdefault(r["pdf"], pymupdf.open(os.path.join(pdf_dir, PDFS[r["pdf"]])))
        pix = doc[r["page"] - 1].get_pixmap(dpi=dpi, clip=pymupdf.Rect(*r["rect"]), alpha=False)
        a = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
        if r.get("notes"):
            # The sheet's Notes column, set right of the column as the scene sets it.
            nx = doc[r["page"] - 1].get_pixmap(dpi=dpi, clip=pymupdf.Rect(*r["notes"]), alpha=False)
            n = Image.frombytes("RGB", (nx.width, nx.height), nx.samples)
            w = round((r["rect"][2] - r["rect"][0] + r["notes"][2] - r["notes"][0]) * dpi / 72)
            both = Image.new("RGB", (w, a.height), "white")
            both.paste(a, (0, 0))
            both.paste(n, (w - n.width, 0))
            a = both
        b = Image.open(r["plot"]).convert("RGB").resize(a.size)
        ga, gb = ImageOps.grayscale(a), ImageOps.grayscale(b)
        A, B = 255 - np.asarray(ga, dtype=np.int16), 255 - np.asarray(gb, dtype=np.int16)
        # Ink present on one side and absent (even 1 px around) on the other.
        Ad = 255 - np.asarray(ga.filter(ImageFilter.MinFilter(3)), dtype=np.int16)
        Bd = 255 - np.asarray(gb.filter(ImageFilter.MinFilter(3)), dtype=np.int16)
        only_a = (A > 128) & (Bd < 64)
        only_b = (B > 128) & (Ad < 64)
        inked = ((A > 128) | (B > 128)).sum()
        side = Image.new("RGB", (a.width * 2 + 20, a.height), "white")
        side.paste(a, (0, 0))
        side.paste(b, (a.width + 20, 0))
        side.save(os.path.join(out, f"{r['name']}-side.png"))
        rgb = np.full((a.height, a.width, 3), 255, dtype=np.uint8)
        both = (A > 128) & (B > 128)
        rgb[both] = (0, 0, 0)
        rgb[(A > 128) & ~both] = (220, 0, 0)
        rgb[(B > 128) & ~both] = (0, 60, 230)
        Image.fromarray(rgb).save(os.path.join(out, f"{r['name']}-overlay.png"))
        diff = np.full((a.height, a.width, 3), 255, dtype=np.uint8)
        diff[only_a] = (220, 0, 0)
        diff[only_b] = (0, 60, 230)
        Image.fromarray(diff).save(os.path.join(out, f"{r['name']}-diff.png"))
        print(f"{r['name']}: mismatch {100 * (only_a.sum() + only_b.sum()) / max(inked, 1):.2f}% (Schneider-only {only_a.sum()} px, Plot-only {only_b.sum()} px)")
    os.remove(sys.argv[1])


if __name__ == "__main__":
    main()
