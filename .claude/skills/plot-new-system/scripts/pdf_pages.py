#!/usr/bin/env python3
"""Look inside a maker's PDF before lifting a product view from it.

    python3 pdf_pages.py <pdf>                              # every page: size, vector drawings, text blocks
    python3 pdf_pages.py <pdf> --render <page> <out.png> [--dpi 110] [--clip x0,y0,x1,y1]
    python3 pdf_pages.py <pdf> --words <page> [--clip x0,y0,x1,y1]

Pages are numbered from 1. Boxes are PDF points (1/72 in), origin at the page's
top left, y down: the same numbers pdf_stencil.py takes for --clip. A rendered
PNG is drawn at --dpi, so a pixel (px, py) is the point (px, py) * 72 / dpi.
Needs PyMuPDF (pip install pymupdf).
"""
import argparse
import json
import signal
import sys

if hasattr(signal, "SIGPIPE"):  # piped to head: stop quietly (Windows has no SIGPIPE)
    signal.signal(signal.SIGPIPE, signal.SIG_DFL)

try:
    import pymupdf
except ImportError:  # older PyMuPDF
    try:
        import fitz as pymupdf  # type: ignore
    except ImportError:
        sys.exit("Needs PyMuPDF: pip install pymupdf")


def r2(v):
    return round(float(v), 1)


def box(r):
    return [r2(r[0]), r2(r[1]), r2(r[2]), r2(r[3])]


def parse_clip(s):
    if not s:
        return None
    v = [float(x) for x in s.split(",")]
    if len(v) != 4:
        sys.exit("--clip needs x0,y0,x1,y1")
    return pymupdf.Rect(*v)


def page_at(doc, n):
    if not 1 <= n <= doc.page_count:
        sys.exit(f"Page {n} is not in this PDF (it has {doc.page_count})")
    return doc[n - 1]


def summary(doc):
    pages = []
    for i, page in enumerate(doc):
        drawings = page.get_drawings()
        lines = sum(1 for d in drawings for it in d["items"] if it[0] in ("l", "c", "re", "qu"))
        blocks = []
        for b in page.get_text("blocks"):
            if b[6] != 0:  # image block
                continue
            text = " ".join(b[4].split())
            if text:
                blocks.append({"box": box(b[:4]), "text": text[:160]})
        pages.append({
            "page": i + 1,
            "size_pt": [r2(page.rect.width), r2(page.rect.height)],
            "size_in": [round(page.rect.width / 72, 2), round(page.rect.height / 72, 2)],
            "drawings": len(drawings),
            "segments": lines,
            "images": len(page.get_images(full=True)),
            "text_blocks": blocks,
        })
    return {"file": doc.name, "pages": pages}


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("pdf")
    ap.add_argument("--render", nargs=2, metavar=("PAGE", "OUT_PNG"))
    ap.add_argument("--dpi", type=int, default=110)
    ap.add_argument("--words", type=int, metavar="PAGE")
    ap.add_argument("--clip", help="x0,y0,x1,y1 in points: render or list only this box")
    a = ap.parse_args()
    doc = pymupdf.open(a.pdf)
    clip = parse_clip(a.clip)
    if a.render:
        page = page_at(doc, int(a.render[0]))
        pix = page.get_pixmap(dpi=a.dpi, clip=clip)
        pix.save(a.render[1])
        print(json.dumps({"png": a.render[1], "px": [pix.width, pix.height], "dpi": a.dpi,
                          "pt_per_px": round(72 / a.dpi, 4), "origin_pt": box(clip or page.rect)[:2]}))
        return
    if a.words:
        page = page_at(doc, a.words)
        words = page.get_text("words", clip=clip)
        print(json.dumps({"page": a.words, "words": [{"box": box(w[:4]), "text": w[4]} for w in words]}, indent=1))
        return
    print(json.dumps(summary(doc), indent=1))


if __name__ == "__main__":
    main()
