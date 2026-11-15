"""B02 background: the same two pictures, cropped to the new addon wing (Visio page points X 648-1320, Y 151-490 from the top left)."""
import sys, pymupdf as fitz
src, out = sys.argv[1], sys.argv[2]
X0, Y0, X1, Y1 = 648, 151, 1320, 490
d = fitz.open(src); p = d[0]
content = open(sys.argv[3], "rb").read()
d.update_stream(p.get_contents()[0], content)
p.set_mediabox(fitz.Rect(X0, 1584 - Y1, X1, 1584 - Y0))
d.save(out, garbage=4, deflate=True)
