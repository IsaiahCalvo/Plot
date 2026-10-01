"""Schneider crops for the review set: render each region of SE-011 at the plan's dpi.

    python3 scripts/typical-gen/review-crops.py <SE-011.pdf> <crops.json>

Called by review.mjs, which writes Plot's side of each region at the same scale and framing.
"""
import json
import os
import sys

import pymupdf


def main() -> None:
    doc = pymupdf.open(sys.argv[1])
    for c in json.load(open(sys.argv[2])):
        pix = doc[c["page"] - 1].get_pixmap(dpi=c["dpi"], clip=pymupdf.Rect(*c["rect"]), alpha=False)
        pix.save(c["png"])
    os.remove(sys.argv[2])


if __name__ == "__main__":
    main()
