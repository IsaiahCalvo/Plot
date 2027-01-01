import pymupdf as fitz, numpy as np, sys
src, out = sys.argv[1], sys.argv[2]
d=fitz.open(src);p=d[0]
c=d.xref_stream(p.get_contents()[0]).decode('latin1')
print(repr(c[:300]))
def clean(x):
    pix=fitz.Pixmap(d,x)
    a=np.frombuffer(pix.samples,dtype=np.uint8).reshape(pix.height,pix.width,3).astype(int)
    r,g,b=a[...,0],a[...,1],a[...,2]
    green=(g>r+35)&(g>b+25)
    blue=(b>r+40)&(b>g+25)
    red=(r>g+60)&(r>b+60)
    m=green|blue|red
    # dilate 3px
    import cv2
    dm=cv2.dilate(m.astype(np.uint8),np.ones((5,5),np.uint8))
    if x==24:
        dm[1440:,:]=1; dm[1330:,:700]=1
    img=a.astype(np.uint8)
    inp=cv2.inpaint(img,dm,5,cv2.INPAINT_TELEA)
    v=inp.astype(int).mean(axis=2)
    keep=(v>195)&(v<245)
    sel=dm.astype(bool)
    out=img.copy()
    out[sel]=255
    both=sel&keep
    out[both]=inp[both]
    img=out
    if x==24:
        img[1440:,:]=255; img[1330:,:700]=255
    a=img
    newpix=fitz.Pixmap(fitz.csRGB,pix.width,pix.height,a.astype(np.uint8).tobytes(),False)
    return newpix
nd=fitz.open(); np_=nd.new_page(width=p.rect.width,height=p.rect.height)
for x in (23,24):
    pm=clean(x); pm.save(f'/tmp/claude-0/-home-user/fdc23813-6e09-58dc-9e22-2d357c30863a/scratchpad/s7/clean{x}.png')
# insert images into new page via raw content
xr={}
for x in (23,24):
    # temp insert to get xref
    xr[x]=np_.insert_image(fitz.Rect(0,0,1,1),filename=f'/tmp/claude-0/-home-user/fdc23813-6e09-58dc-9e22-2d357c30863a/scratchpad/s7/clean{x}.png')
imgs=np_.get_images(full=True); print(imgs)
names={i[0]:i[7] for i in imgs}
body=f"""q
324 345.05 898.4 932.95 re
W* n
1370.63 0 0 -1059.13 -76.884 1377.82 cm
/{names[xr[23]]} Do Q
q
1225.74 1110.99 m
1872 1106.48 l
1865.06 112.07 l
1218.8 116.59 l
1225.74 1110.99 l
h
W* n
-7.3505 -1052.85 -813.57 5.6798 2001.51 1164.03 cm
/{names[xr[24]]} Do Q
"""
for cx in np_.get_contents(): nd.update_stream(cx,b'')
nd.update_stream(np_.get_contents()[0],body.encode())
nd.save(out,garbage=3,deflate=True)
fitz.open(out)[0].get_pixmap(dpi=40).save(out.replace('.pdf','-40.png'))
