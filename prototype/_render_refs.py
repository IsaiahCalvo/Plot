import os
import fitz

out = r"C:\Users\icalvo\Projects\Plot\prototype\ref"
os.makedirs(out, exist_ok=True)

jobs = [
    (
        r"C:\Users\icalvo\OneDrive - Eastern DataComm, LLC\Documents\Projects\Adelphi\Adelphi University - Verkada Access Control and New Alarms Design.pdf",
        "adelphi-design",
    ),
    (
        r"C:\Users\icalvo\OneDrive - Eastern DataComm, LLC\Documents\Projects\Adelphi\Adelphi University.pdf",
        "adelphi-uni",
    ),
    (
        r"C:\Users\icalvo\OneDrive - Eastern DataComm, LLC\Documents\Projects\Woodland Park\Woodland Park Library.pdf",
        "woodland-library-visio",
    ),
    (
        r"C:\Users\icalvo\OneDrive - Eastern DataComm, LLC\Documents\Projects\Woodland Park\WP-AHB-Library-Security-Markups.pdf",
        "woodland-ahb-markups",
    ),
]

for path, name in jobs:
    if not os.path.exists(path):
        print("MISSING", path)
        continue
    doc = fitz.open(path)
    print(f"\n=== {name} ===")
    print("pages", doc.page_count)
    for i in range(min(doc.page_count, 4)):
        p = doc[i]
        r = p.rect
        print(f"  p{i+1} {r.width:.1f}x{r.height:.1f} rot={p.rotation}")
        pix = p.get_pixmap(matrix=fitz.Matrix(1.5, 1.5), alpha=False)
        dest = os.path.join(out, f"{name}-p{i+1}.png")
        pix.save(dest)
        print("  wrote", dest, pix.width, pix.height)
        text = p.get_text("text")[:1500]
        print("  text:", " | ".join(text.splitlines()[:40]))
