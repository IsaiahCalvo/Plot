# Calvary Old Bridge B02 (Nov 10): the same page as plans/addon-wing.pdf with its two pictures swapped:
# the aerial (xref 79) for a grey, light copy (it is only the setting around the wing), and the marked-up
# sketch (xref 99) for the cleaned one from clean_sketch_nov10.py. Page size, picture places and clip paths
# are untouched, so the plan box, crop and scale on the Sheet stay.
# usage: b02_pdf_nov10.py <addon-wing.pdf> <aerial.png> <sketch-clean.png> <out.pdf>
import sys, io, numpy as np, cv2, pymupdf as fitz
src, aerial, sketch, out = sys.argv[1:5]
a = cv2.imread(aerial)
g = cv2.cvtColor(a, cv2.COLOR_BGR2GRAY).astype(np.float32)
g = cv2.GaussianBlur(g, (0, 0), 1.0)
light = np.clip(255 - (255 - g) * 0.22, 0, 255).astype(np.uint8)
ok, ja = cv2.imencode('.jpg', light, [cv2.IMWRITE_JPEG_QUALITY, 85])
s = cv2.imread(sketch, cv2.IMREAD_GRAYSCALE)
s = (255 - (255 - s.astype(np.float32)) * 0.6).astype(np.uint8)      # ink to a dark grey, so the Devices lead
ok, js = cv2.imencode('.png', s)
d = fitz.open(src); p = d[0]
p.replace_image(79, stream=ja.tobytes())
p.replace_image(99, stream=js.tobytes())
d.save(out, garbage=4, deflate=True)
d2 = fitz.open(out); print(d2[0].rect, d2[0].rotation, [(i[0], i[2], i[3]) for i in d2[0].get_images()][:3])
