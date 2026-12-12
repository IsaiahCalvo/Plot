# Calvary round 5: swap pictures inside a plan PDF, page and picture places untouched (so box, crop and scale stay).
# usage: round5_pdf.py site <site-aerial-turned-clean.pdf> <aerial5.png> <out.pdf>
#        round5_pdf.py wing <addon-wing-clean.pdf> <out.pdf>      (aerial round the wing to white, loose specks off the sketch)
import sys, numpy as np, cv2, pymupdf as fitz
mode, src = sys.argv[1], sys.argv[2]
d = fitz.open(src); p = d[0]
shown = {i['width']: i['xref'] for i in p.get_image_info(xrefs=True)}       # the pictures the page draws now
big, sk0 = 79, 99                                                          # the page's names for the aerial and the sketch (as b01/b02_pdf_nov10.py)
if mode == 'site':
    ok, ja = cv2.imencode('.jpg', cv2.imread(sys.argv[3]), [cv2.IMWRITE_JPEG_QUALITY, 90])
    p.replace_image(big, stream=ja.tobytes()); out = sys.argv[4]
else:
    out = sys.argv[3]
    w = np.full((16, 16, 3), 255, np.uint8); ok, pw = cv2.imencode('.png', w)
    p.replace_image(big, stream=pw.tobytes())
    sk = sk0
    pix = fitz.Pixmap(d, shown[1677]); a = np.frombuffer(pix.samples, np.uint8).reshape(pix.h, pix.w, pix.n)[..., :3].copy()
    g = a.min(2)
    a[g > 205] = 255                                                             # paper noise
    dark = (a.min(2) < 200).astype(np.uint8)
    n, l, st, _ = cv2.connectedComponentsWithStats(dark, connectivity=8)
    bigc = np.isin(l, np.where(st[:, 4] > 60)[0][1:]).astype(np.uint8)
    near = cv2.dilate(bigc, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (31, 31)))
    k = 0
    for i in range(1, n):
        x, y, ww, hh, ar = st[i]
        if ar <= 60 and not near[y:y + hh, x:x + ww].any(): a[y:y + hh, x:x + ww][l[y:y + hh, x:x + ww] == i] = 255; k += 1
    print('specks', k, a.shape)
    ok, ps = cv2.imencode('.png', cv2.cvtColor(a, cv2.COLOR_RGB2BGR)); p.replace_image(sk, stream=ps.tobytes())
d.save(out, garbage=4, deflate=True)
d2 = fitz.open(out); print(d2[0].rect, d2[0].rotation, [(i['xref'], [round(v, 1) for v in i['bbox']], i['width'], i['height']) for i in d2[0].get_image_info(xrefs=True)])
