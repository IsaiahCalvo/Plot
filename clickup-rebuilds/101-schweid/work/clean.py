# Clean plan: the phone photo of the marked-up plant plan (xref 23), no System Surveyor marks.
import pymupdf as fitz
d=fitz.open('../originals/layout.pdf'); p=d[0]
info=[k for k in p.get_image_info(xrefs=True) if k['xref']==23][0]; R=fitz.Rect(info['bbox']); print(R)
n=fitz.open(); q=n.new_page(width=R.width,height=R.height); q.insert_image(q.rect,pixmap=fitz.Pixmap(d,23))
n.save('clean.pdf',garbage=3,deflate=True)
