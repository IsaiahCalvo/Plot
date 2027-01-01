import numpy as np, sys
from PIL import Image
from scipy import ndimage
Image.MAX_IMAGE_PIXELS=None
src,dst=sys.argv[1],sys.argv[2]
im=Image.open(src).convert("RGB")
if len(sys.argv)>3:
  im=im.crop(tuple(map(int,sys.argv[3].split(","))))
a=np.asarray(im).astype(np.int16)
mx=a.max(-1);mn=a.min(-1);sat=mx-mn
g=np.asarray(im.convert('L')).copy()
col=ndimage.binary_dilation(sat>35,iterations=3)
flat=(g>=120)&(g<=215)&(sat<15)
flat=ndimage.binary_opening(flat,structure=np.ones((21,21)))
flat=ndimage.binary_closing(flat,structure=np.ones((15,15)))
flat=ndimage.binary_dilation(flat,iterations=4)
dark=(g>=70)&(g<=105)&(sat<15)
dark=ndimage.binary_opening(dark,structure=np.ones((41,41)))
dark=ndimage.binary_dilation(ndimage.binary_fill_holes(ndimage.binary_closing(dark,structure=np.ones((25,25)))),iterations=6)
g[col|dark]=255
# inside flat gray boxes: the white label text and the box go; keep black plan ink
g[flat&(g>60)]=255
o=Image.fromarray(g)
if False:
  x0,y0,x1,y1=map(int,sys.argv[3].split(',')); o=o.crop((x0,y0,x1,y1))
o=o.resize((o.width//2,o.height//2),Image.LANCZOS)
o.save(dst); print(o.size)
