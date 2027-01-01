"""Plan backgrounds for Plot from the Visio PDF: only the aerial photo and the addon floor scan
(the Visio's own symbols and words left out), moved to the page origin (no offset MediaBox).
site: whole photo (Visio page X 648-1494, Y 151-1546 from top left), turned 90 deg clockwise.
addon: the addon wing (X 648-1320, Y 151-490)."""
import sys, pymupdf as fitz
src, contentfile, outdir = sys.argv[1:4]
images = open(contentfile, "rb").read()
def make(out, X0, Y0, X1, Y1, rot):
    d = fitz.open(src); p = d[0]
    ty = 1584 - Y1  # PDF y of the box bottom
    d.update_stream(p.get_contents()[0], b"1 0 0 1 %.3f %.3f cm\n" % (-X0, -ty) + images)
    p.set_mediabox(fitz.Rect(0, 0, X1 - X0, Y1 - Y0)); p.set_cropbox(p.mediabox)
    p.set_rotation(rot)
    d.save(out, garbage=4, deflate=True)
make(outdir + "/site-aerial-turned.pdf", 648, 150.98, 1494, 1546.248, 90)
make(outdir + "/addon-wing.pdf", 648, 151, 1320, 490, 0)
