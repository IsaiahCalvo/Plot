# Calvary Old Bridge B01 (Nov 10): the same page as plans/site-aerial-turned.pdf with the aerial (xref 79)
# swapped for the cleaned one from clean_aerial_nov10.py. Page size, picture places and clip paths
# are untouched, so the plan box, crop and scale on the Sheet stay. The sketch picture (xref 99) lies in
# the part the Sheet crops off and is left as it is.
# usage: b01_pdf_nov10.py <site-aerial-turned.pdf> <aerial-clean.png> <out.pdf>
import sys, cv2, pymupdf as fitz
src, aerial, out = sys.argv[1:4]
ok, ja = cv2.imencode('.jpg', cv2.imread(aerial), [cv2.IMWRITE_JPEG_QUALITY, 90])
d = fitz.open(src); p = d[0]
p.replace_image(79, stream=ja.tobytes())
p.set_rotation(0)        # Plot placed the old file by its unturned page (846 x 1395); a turned page lands on its side
d.save(out, garbage=4, deflate=True)
d2 = fitz.open(out); print(d2[0].rect, d2[0].rotation, [(i[0], i[2], i[3]) for i in d2[0].get_images()][:2])
