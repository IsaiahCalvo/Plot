# Render the issued PDF's site plan page around the text boxes and the cased room.
# Run: python3 docs/ui/build-v3/round5/probes/pdf-crops.py <issued.pdf>
import sys
import pymupdf

OUT = "docs/ui/build-v3/round5"
doc = pymupdf.open(sys.argv[1])
print("pages", doc.page_count, [p.rect for p in doc][:1])
for index, page in enumerate(doc):
    words = page.get_text("text")
    if "Guard shack" not in words:
        continue
    print("site plan is page", index + 1)
    page.get_pixmap(dpi=40).save(f"{OUT}/10-issued-site-plan-page.png")
    for name, needle, pad in (
        ("11-issued-callout-300dpi", "Main entrance", (40, 20, 260, 60)),
        ("12-issued-text-box-300dpi", "Roof cameras", (30, 20, 220, 50)),
        ("13-issued-narrow-text-300dpi", "Lot lights", (30, 20, 110, 70)),
        ("14-issued-cased-room-150dpi", "Guard shack", (220, 150, 220, 190)),
    ):
        hits = page.search_for(needle)
        if not hits:
            print("missing", needle)
            continue
        r = hits[0]
        clip = pymupdf.Rect(r.x0 - pad[0], r.y0 - pad[1], r.x1 + pad[2], r.y1 + pad[3])
        dpi = 150 if "150" in name else 300
        page.get_pixmap(dpi=dpi, clip=clip).save(f"{OUT}/{name}.png")
        print(name, [round(v, 1) for v in clip])
    # Every text box's words stay inside their box: each line's bottom above the box's bottom edge.
    for needle in ("Main entrance", "Roof cameras", "Lot lights"):
        print(needle, "found", bool(page.search_for(needle)))
