import pymupdf as fitz, json, sys
from PIL import Image
S=9.0/(1320/137.3333)   # pt per px so the plan prints at 1/8" = 1'-0"
crops={'floor1':(30,95,1495,775),'floor2':(30,95,1512,770),'floor3':(20,25,1512,680)}
meta={}
for n,(x0,y0,x1,y1) in crops.items():
    im=Image.open(f'plans/{n}.png').convert('RGB')
    W,H=im.size
    im=im.rotate(180)            # room names and dimensions read right side up
    # crop box in rotated coords
    rx0,ry0,rx1,ry1=W-x1,H-y1,W-x0,H-y0
    c=im.crop((rx0,ry0,rx1,ry1)); c.save(f'plans/{n}-turned.png')
    doc=fitz.open(); w,h=c.width*S,c.height*S
    pg=doc.new_page(width=w,height=h); pg.insert_image(pg.rect,filename=f'plans/{n}-turned.png')
    doc.save(f'plans/{n}-turned.pdf')
    meta[n]=dict(W=W,H=H,rx0=rx0,ry0=ry0,S=S,w=w,h=h)
json.dump(meta,open('work/plans-meta.json','w'),indent=1); print(meta)
