import os
import fitz

src = r"C:\Users\icalvo\Downloads\SE-011 Security Shop Drawing Rev2 - 05.06.25.pdf"
out = r"C:\Users\icalvo\Projects\Plot\prototype\ref"
os.makedirs(out, exist_ok=True)
doc = fitz.open(src)

# Find floor-plan / notes pages by text
hits = []
for i in range(doc.page_count):
    t = doc[i].get_text("text")
    if "SEC-B05" in t or "NOTES" in t and "FLOOR" in t.upper():
        hits.append((i + 1, t[:400].replace("\n", " | ")))
print("hits", len(hits))
for h in hits[:20]:
    print(h[0], h[1][:220])

# Render cover + a few likely title-block pages
for n in [1, 2, 10, 11, 12]:
    if n > doc.page_count:
        continue
    p = doc[n - 1]
    pix = p.get_pixmap(matrix=fitz.Matrix(2.0, 2.0), alpha=False)
    dest = os.path.join(out, f"se011-p{n}.png")
    pix.save(dest)
    print("wrote", dest, pix.width, pix.height, "rect", p.rect)

# High-res crop of right title strip on page 11
p = doc[10]
mat = fitz.Matrix(3.0, 3.0)
pix = p.get_pixmap(matrix=mat, alpha=False)
pix.save(os.path.join(out, "se011-p11-full.png"))
w, h = pix.width, pix.height
# right 18%
clip = fitz.IRect(int(w * 0.80), 0, w, h)
# use PIL
from PIL import Image
im = Image.open(os.path.join(out, "se011-p11-full.png"))
im.crop((int(w * 0.78), 0, w, h)).save(os.path.join(out, "se011-p11-title.png"))
im.crop((int(w * 0.62), 0, int(w * 0.82), int(h * 0.45))).save(os.path.join(out, "se011-p11-notes.png"))
print("cropped title/notes")

# Blocks / words in right strip
words = p.get_text("dict")
print("--- right-side blocks page 11 ---")
pw = p.rect.width
for b in words.get("blocks", []):
    if b.get("type") != 0:
        continue
    x0, y0, x1, y1 = b["bbox"]
    if x0 < pw * 0.72:
        continue
    line = " ".join(s["text"] for l in b.get("lines", []) for s in l.get("spans", []))
    if line.strip():
        print(f"  {x0:.0f},{y0:.0f} {line[:120]}")
