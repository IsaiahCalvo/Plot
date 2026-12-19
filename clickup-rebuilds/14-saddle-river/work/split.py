import io, pymupdf as fitz
from PIL import Image
CROPS={0:(150,250,980,1150),1:(140,140,2320,1720),2:(140,380,2320,1260)}
NAMES={0:'B01-basement',1:'B02-lower-level',2:'B03-upper-level'}
for p,(x0,y0,x1,y1) in CROPS.items():
    im=Image.open(f'/tmp/claude-0/sr/clean{p}.png').convert('L')
    s=im.width/3024
    c=im.crop((int(x0*s),int(y0*s),int(x1*s),int(y1*s)))
    c=c.point(lambda v: 255 if v>235 else v).quantize(16).convert('L')
    buf=io.BytesIO(); c.save(buf,'PNG',optimize=True)
    out=fitz.open(); pg=out.new_page(width=x1-x0,height=y1-y0)
    pg.insert_image(pg.rect,stream=buf.getvalue())
    fn=f'/mnt/project-files/clickup-rebuilds/14-saddle-river/plans/{NAMES[p]}.pdf'
    out.save(fn,deflate=True); print(fn, len(buf.getvalue()))
