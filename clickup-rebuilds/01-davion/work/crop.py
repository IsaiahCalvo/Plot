import pymupdf as fitz, sys
def crop(src,r,out,png=None):
    s=fitz.open(src); sp=s[0]; r=fitz.Rect(r)
    sp.set_cropbox((r*sp.derotation_matrix).normalize())
    s.save(out,garbage=3,deflate=True)
    if png: fitz.open(out)[0].get_pixmap(dpi=30).save(png)
if __name__=='__main__':
    crop(sys.argv[1],[float(x) for x in sys.argv[2].split(',')],sys.argv[3],sys.argv[4] if len(sys.argv)>4 else None)
