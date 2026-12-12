"""Lift EDC's two site photos off the design page: the wall by the boiler room (new Trove) and the gate panorama.
The PDF stores both flipped top to bottom and draws them flipped back, so flip them.
usage: python3 -I photos.py <design.pdf> <out dir>   writes trove-wall.jpg and gate.jpg"""
import io, sys
import pymupdf
from PIL import Image

doc = pymupdf.open(sys.argv[1])
page = doc[0]
# By size on the page: the 289 x 322 pt photo is the boiler room wall, the 705 x 207 pt one the gate.
for name, (w, h) in (("trove-wall", (288.87, 321.77)), ("gate", (705, 207.23))):
    for info in page.get_image_info(xrefs=True):
        x0, y0, x1, y1 = info["bbox"]
        if abs((x1 - x0) - w) < 2 and abs((y1 - y0) - h) < 2:
            raw = doc.extract_image(info["xref"])["image"]
            Image.open(io.BytesIO(raw)).convert("RGB").transpose(Image.Transpose.FLIP_TOP_BOTTOM).save(f"{sys.argv[2]}/{name}.jpg", quality=90)
            break
    else:
        sys.exit(f"no {name} photo on the page")
