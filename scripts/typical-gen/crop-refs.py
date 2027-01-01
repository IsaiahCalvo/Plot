"""Crop the Schneider SE-011 detail columns that Plot's generated typicals copy.

    python3 scripts/typical-gen/crop-refs.py <SE-011.pdf> <out dir> <dpi>

Door Type A1 is the left column of SEC-L01 (PDF page 81); Camera Type N1 is
the left half of SEC-O01 (PDF page 95). Crops are rendered at the same paper
scale as the generated PNGs so the two sit side by side at true size.
"""
import sys

import pymupdf

CROPS = {
    "ref-a1.png": (81, (58, 22, 336, 782)),
    "ref-n1.png": (95, (58, 22, 574, 782)),
}


def main() -> None:
    pdf, out, dpi = sys.argv[1], sys.argv[2], int(sys.argv[3])
    doc = pymupdf.open(pdf)
    for name, (page, rect) in CROPS.items():
        pix = doc[page - 1].get_pixmap(dpi=dpi, clip=pymupdf.Rect(*rect))
        pix.save(f"{out}/{name}")
        print(f"wrote {name} {pix.width}x{pix.height}")


if __name__ == "__main__":
    main()
