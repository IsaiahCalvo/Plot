# Crop the issued plan's Note: list out of a Plot PDF at 300 dpi, for docs/ui/notes-box.
#   python3 -I scripts/notes-box-pdf.py <issued.pdf> <out.png>
import sys
import pymupdf

doc = pymupdf.open(sys.argv[1])
for page in doc:
    hits = page.search_for("Note:")
    if not hits:
        continue
    r = hits[0]
    clip = pymupdf.Rect(r.x0 - 20, r.y0 - 14, min(page.rect.x1, r.x0 + 300), r.y0 + 70)
    page.get_pixmap(dpi=300, clip=clip).save(sys.argv[2])
    spans = [s for b in page.get_text("dict")["blocks"] for l in b.get("lines", []) if abs(l["dir"][1]) < 0.01 for s in l["spans"]]
    near = [s for s in spans if r.y0 - 1 <= s["bbox"][1] < r.y0 + 70 and r.x0 - 20 <= s["bbox"][0] < r.x0 + 300]
    for s in near[:6]:
        print(round(s["size"], 2), s["font"], [round(v, 1) for v in s["bbox"][:2]], s["text"][:50], hex(s["color"]))
    break
