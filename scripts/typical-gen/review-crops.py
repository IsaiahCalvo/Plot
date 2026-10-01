"""Schneider crops for the review set: render each region of SE-011 at the plan's dpi.

    python3 scripts/typical-gen/review-crops.py <SE-011.pdf> <crops.json>

Called by review.mjs, which writes Plot's side of each region at the same scale and framing.
"""
import json
import os
import sys

import pymupdf


def main() -> None:
    docs = {}
    for c in json.load(open(sys.argv[2])):
        # Each crop may name its own PDF (camera typicals of the other jobs); default: argv[1].
        path = c.get("pdf") or sys.argv[1]
        doc = docs.setdefault(path, pymupdf.open(path))
        page = doc[c["page"] - 1]
        # Rects are measured on the page as shown (rotated sheets too), which is what the clip takes.
        pix = page.get_pixmap(dpi=c["dpi"], clip=pymupdf.Rect(*c["rect"]), alpha=False)
        pix.save(c["png"])
    os.remove(sys.argv[2])


if __name__ == "__main__":
    main()
