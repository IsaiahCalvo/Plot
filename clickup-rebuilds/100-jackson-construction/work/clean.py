# Clean plan: the scanned A-3 picture from the System Surveyor layout (xref 30), no markers.
import pymupdf as fitz
d=fitz.open('../originals/update.pdf'); p=d[0]
info=[k for k in p.get_image_info(xrefs=True) if k['xref']==30][0]; R=fitz.Rect(info['bbox']); print(R,info['transform'])
n=fitz.open(); q=n.new_page(width=R.width,height=R.height); q.insert_image(q.rect,pixmap=fitz.Pixmap(d,30))
n.save('clean.pdf',garbage=3,deflate=True); q.get_pixmap(dpi=30).save('c0.png')
