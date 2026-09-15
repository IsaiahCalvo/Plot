import os
import fitz
from PIL import Image

out = r"C:\Users\icalvo\Projects\Plot\prototype\ref"
os.makedirs(out, exist_ok=True)

adelphi = os.path.join(out, "adelphi-design-p1.png")
im = Image.open(adelphi)
w, h = im.size
im.crop((int(w * 0.78), 0, w, h)).save(os.path.join(out, "adelphi-titleblock.png"))
print("adelphi title crop", w, h)

vis = os.path.join(out, "woodland-library-visio-p1.png")
im2 = Image.open(vis)
vw, vh = im2.size
im2.crop((int(vw * 0.16), int(vh * 0.08), int(vw * 0.84), int(vh * 0.76))).save(
    os.path.join(out, "woodland-plan-crop.png")
)
print("woodland visio crop", vw, vh)

png = r"C:\Users\icalvo\OneDrive - Eastern DataComm, LLC\Documents\Projects\Woodland Park\Woodland Park Library.png"
if os.path.exists(png):
    Image.open(png).save(os.path.join(out, "woodland-library.png"))
    print("copied png", os.path.getsize(png))

ahb = r"C:\Users\icalvo\OneDrive - Eastern DataComm, LLC\Documents\Projects\Woodland Park\WP-AHB-Library-Security-Markups.pdf"
doc = fitz.open(ahb)
print("ahb pages", doc.page_count)
for i in range(min(doc.page_count, 4)):
    p = doc[i]
    pix = p.get_pixmap(matrix=fitz.Matrix(1.8, 1.8), alpha=False)
    dest = os.path.join(out, f"woodland-ahb-p{i+1}.png")
    pix.save(dest)
    print("ahb", i + 1, p.rect.width, p.rect.height, pix.width, pix.height)
