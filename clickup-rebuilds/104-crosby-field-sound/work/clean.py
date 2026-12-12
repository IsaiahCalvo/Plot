import pymupdf as f, sys
W=sys.argv[1]; d=f.open(W+'/../originals/design.pdf'); p=d[0]
R=f.Rect(110,203,614,1051)*p.rotation_matrix   # aerial as shown: 173,110 - 1021,614
n=f.open(); q=n.new_page(width=R.width,height=R.height)
q.insert_image(q.rect,pixmap=f.Pixmap(d,52))   # stored upright (transform shows it on a page turned 90)
n.save(W+'/plan.pdf'); print(R)
