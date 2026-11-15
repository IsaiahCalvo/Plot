from PIL import Image
import numpy as np
from scipy import ndimage
Image.MAX_IMAGE_PIXELS=None
im=Image.open('img-000.jpg').crop((640,900,7000,7700))
a=np.asarray(im).astype(int)
r,g,b=a[...,0],a[...,1],a[...,2]
def blobs(mask,name,minpx=1500):
  lab,n=ndimage.label(mask)
  out=[]
  for i,sl in enumerate(ndimage.find_objects(lab)):
    sz=(lab[sl]==i+1).sum()
    if sz>=minpx:
      cy=(sl[0].start+sl[0].stop)/2+900; cx=(sl[1].start+sl[1].stop)/2+640
      out.append((int(cx),int(cy),int(sz),sl[1].stop-sl[1].start,sl[0].stop-sl[0].start))
  print(name,out)
blobs((r>220)&(g>70)&(g<140)&(b<70),'orange')
blobs((r<60)&(g>80)&(g<150)&(b>180),'blue')
blobs((r>190)&(g<50)&(b<90),'red')
blobs((r<140)&(g>170)&(b>190),'cyan')
blobs((r>150)&(g<80)&(b>170),'magenta')
blobs((r<50)&(g>50)&(g<120)&(b>110)&(b<190),'navy',800)
