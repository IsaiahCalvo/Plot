import numpy as np, json
from PIL import Image, ImageDraw
from scipy import ndimage
a=np.asarray(Image.open('../originals/layout.png').convert('RGB')).astype(np.float32)
r,g,b=a[...,0],a[...,1],a[...,2]
k=np.clip((b-r-4)/53,0,4)
off=np.stack([np.zeros_like(k),39*k,53*k],-1)
out=(a-off)/(0.8**k)[...,None]
out=np.clip(out,0,255)
M=json.load(open('marks.json'))
z=Image.new('L',(a.shape[1],a.shape[0]),0); d=ImageDraw.Draw(z)
for m,x,y in M:
    d.ellipse((x-21,y-21,x+21,y+21),fill=255)
    if m!='CLUSTER': d.rectangle((x-38,y+12,x+38,y+33),fill=255)
fill=np.asarray(z)>0
fill=ndimage.binary_dilation(fill,iterations=2)
idx=ndimage.distance_transform_edt(fill,return_distances=False,return_indices=True)
out=out[idx[0],idx[1]].copy()
ys,xs=np.where(fill); y0,y1,x0,x1=ys.min()-2,ys.max()+3,xs.min()-2,xs.max()+3
sub=out[y0:y1,x0:x1]; f=fill[y0:y1,x0:x1]
for it in range(400):
    bl=np.stack([ndimage.uniform_filter(sub[...,c],5) for c in range(3)],-1)
    sub[f]=bl[f]
out[y0:y1,x0:x1]=sub
Image.fromarray(out.astype(np.uint8)).save('clean.png')
