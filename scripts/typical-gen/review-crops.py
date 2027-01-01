"""Schneider crops for the review set: render each region of its Schneider PDF at the plan's dpi.

    python3 scripts/typical-gen/review-crops.py <crops.json>

Each crop names its PDF, page, rect (points, as the page displays) and dpi.
Called by review.mjs, which writes Plot's side of each region at the same scale and framing.
"""
import json
import os
import sys

import pymupdf


def main() -> None:
    docs = {}
    for c in json.load(open(sys.argv[1])):
        doc = docs.setdefault(c["pdf"], pymupdf.open(c["pdf"]))
        page = doc[c["page"] - 1]
        # Rects are measured on the page as displayed; PyMuPDF's clip takes displayed
        # coordinates on rotated sheets too (550 Madison and Columbia are stored rotated 90 deg).
        pix = page.get_pixmap(dpi=c["dpi"], clip=pymupdf.Rect(*c["rect"]), alpha=False)
        if c.get("notes"):
            # 550 Madison: the sheet's Notes column set right of the column, as the lifted scene sets it.
            from PIL import Image
            a = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
            nx = page.get_pixmap(dpi=c["dpi"], clip=pymupdf.Rect(*c["notes"]), alpha=False)
            n = Image.frombytes("RGB", (nx.width, nx.height), nx.samples)
            w = round((c["rect"][2] - c["rect"][0] + c["notes"][2] - c["notes"][0]) * c["dpi"] / 72)
            both = Image.new("RGB", (w, a.height), "white")
            both.paste(a, (0, 0))
            both.paste(n, (w - n.width, 0))
            both.save(c["png"])
            continue
        pix.save(c["png"])
    os.remove(sys.argv[1])


if __name__ == "__main__":
    main()
