"""Make the plan background for Plot from the Visio PDF: only the aerial photo and the
addon floor scan (no old symbols or words), cropped to the photo, turned 90 deg."""
import sys, pymupdf as fitz
src, out = sys.argv[1], sys.argv[2]
d = fitz.open(src); p = d[0]
content = b"""q
648 37.752 846 1395.27 re
W* n
846 0 0 -1395.27 648 1433.02 cm
/Image108 Do Q
q
1270 1412.6 m
1305 1214.1 l
697.63 1107 l
662.63 1305.51 l
1270 1412.6 l
h
W* n
-35.002 198.51 607.37 107.1 697.63 1107 cm
/Image162 Do Q
"""
xref = p.get_contents()[0]
d.update_stream(xref, content)
p.set_mediabox(fitz.Rect(648, 1584 - 1433.02, 1494, 1584 - 37.752))
p.set_rotation(int(sys.argv[3]) if len(sys.argv) > 3 else 90)
d.save(out, garbage=4, deflate=True)
