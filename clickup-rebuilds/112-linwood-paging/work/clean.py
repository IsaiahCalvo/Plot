# Upright plan picture per school (stored upright, placed turned on the survey page), coloured marks and legends whitened.
import pymupdf as fitz, io, json, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
LEG={'seaview':[(0,0,0.36,0.16)],'bellhaven':[(0,0.86,0.62,1),(0.72,0.84,1,0.92)]}
out={}
for n in ('seaview','bellhaven'):
    d=fitz.open(f'../originals/{n}-layout.pdf'); pix=fitz.Pixmap(d,21)
    im=Image.frombytes('RGB',(pix.width,pix.height),pix.samples); a=np.asarray(im).astype(int)
    W,H=pix.width,pix.height
    org=(a[...,0]>200)&(a[...,1]>110)&(a[...,1]<200)&(a[...,2]<90)
    lab,k=ndimage.label(org); spots=[]
    for i,s in enumerate(ndimage.find_objects(lab)):
        sz=(lab[s]==i+1).sum()
        if sz<800: continue
        y,x=(s[0].start+s[0].stop)/2,(s[1].start+s[1].stop)/2
        spots.append(dict(u=round(x/W,4),v=round(y/H,4),px=int(sz)))
    sat=(a.max(2)-a.min(2))>60; a[sat]=255; im=Image.fromarray(a.astype('uint8')); dr=ImageDraw.Draw(im)
    for x0,y0,x1,y1 in LEG[n]: dr.rectangle([x0*W,y0*H,x1*W,y1*H],fill=(255,255,255))
    b=io.BytesIO(); im.save(b,'JPEG',quality=88)
    pw=612; ph=round(pw*H/W,1)
    m=fitz.open(); q=m.new_page(width=pw,height=ph); q.insert_image(q.rect,stream=b.getvalue()); m.save(f'plan-{n}.pdf',deflate=True)
    q.get_pixmap(dpi=40).save(f'plan-{n}.png')
    out[n]=dict(w=pw,h=ph,orange=spots); print(n,spots)
json.dump(out,open('spots.json','w'),indent=1)
