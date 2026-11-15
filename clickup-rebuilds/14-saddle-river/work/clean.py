import json, numpy as np, pymupdf as fitz
from PIL import Image
PDF='/mnt/project-files/clickup-rebuilds/14-saddle-river/originals/layouts-v5.pdf'
spk=[x for x in json.load(open('/tmp/claude-0/sr/spk.json')) if x['area']>450 and 28<=x['w']<=42 and 28<=x['h']<=50]
json.dump(spk,open('/tmp/claude-0/sr/spk-clean.json','w'),indent=0)
d=fitz.open(PDF); out=fitz.open()
W,H=42*72,30*72
for pn in range(3):
    p=d[pn]; im=p.get_images()[0]; r=p.get_image_rects(im[0])[0]
    pix=fitz.Pixmap(d,im[0]); a=np.frombuffer(pix.samples,dtype=np.uint8).reshape(pix.height,pix.width,3).copy()
    ai=a.astype(int); R,G,B=ai[:,:,0],ai[:,:,1],ai[:,:,2]
    red=((R>130)&(R-G>35)&(R-B>25))|((R>180)&(R-G>25)&(R-B>50))|((R>190)&(R-G>12)&(R-B>8))          # red / orange markup and callouts
    a[red]=255
    from scipy import ndimage
    neu=(np.abs(R-G)<6)&(np.abs(G-B)<6)&(R>=150)&(R<=170)
    lab,n=ndimage.label(ndimage.binary_closing(neu,iterations=3))
    for i,sl in enumerate(ndimage.find_objects(lab)):
        h=sl[0].stop-sl[0].start; w=sl[1].stop-sl[1].start
        if 26<=w<=110 and 8<=h<=40 and neu[sl].mean()>0.4:
            a[sl[0].start-2:sl[0].stop+2, sl[1].start-2:sl[1].stop+2]=255
    yy,xx=np.mgrid[0:pix.height,0:pix.width]
    for s in spk:
        if s['page']!=pn: continue
        cx=(s['px']-r.x0)/r.width*pix.width; cy=(s['py']-r.y0)/r.height*pix.height
        x0,x1=int(cx-24),int(cx+24); y0,y1=int(cy-24),int(cy+24)
        sub=(xx[y0:y1,x0:x1]-cx)**2+(yy[y0:y1,x0:x1]-cy)**2<22**2
        a[y0:y1,x0:x1][sub]=255
        a[int(cy+19):int(cy+52), int(cx-36):int(cx+36)]=255
    Image.fromarray(a).save(f'/tmp/claude-0/sr/clean{pn}.png')
    pg=out.new_page(width=W,height=H)
    pg.insert_image(fitz.Rect(0,0,W,H),filename=f'/tmp/claude-0/sr/clean{pn}.png')
    print(pn, r)
out.save('/mnt/project-files/clickup-rebuilds/14-saddle-river/plans/backgrounds-clean.pdf',deflate=True)
