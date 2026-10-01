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
        # 550 Madison and Columbia sheets are stored rotated 90 deg; rects are given as displayed.
        clip = pymupdf.Rect(*c["rect"]) * page.derotation_matrix if page.rotation else pymupdf.Rect(*c["rect"])
        pix = page.get_pixmap(dpi=c["dpi"], clip=clip, alpha=False)
        pix.save(c["png"])
    os.remove(sys.argv[1])


if __name__ == "__main__":
    main()
