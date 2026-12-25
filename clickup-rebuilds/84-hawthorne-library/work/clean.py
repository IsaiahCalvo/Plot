import pymupdf as fitz
# Strip the markers, tags and legend (vector art and text) off the plan page, keep the pictures.
d=fitz.open('../originals/design.pdf'); d.select([1]); p=d[0]
p.add_redact_annot(fitz.Rect(60,130,2200,1600))
p.apply_redactions(images=fitz.PDF_REDACT_IMAGE_NONE, graphics=fitz.PDF_REDACT_LINE_ART_REMOVE_IF_TOUCHED, text=fitz.PDF_REDACT_TEXT_REMOVE)
d.save('stripped.pdf')
n=fitz.open(); s=fitz.open('stripped.pdf')
MAIN=fitz.Rect(72,144,1900,1566); UP=fitz.Rect(1962,1002,2166,1400)
m=n.new_page(width=MAIN.width,height=MAIN.height); m.show_pdf_page(m.rect,s,0,clip=MAIN)
u=n.new_page(width=UP.width*2,height=UP.height*2); u.show_pdf_page(u.rect,s,0,clip=UP)
n.save('clean.pdf',garbage=3,deflate=True)
n[0].get_pixmap(dpi=36).save('c0.png')
