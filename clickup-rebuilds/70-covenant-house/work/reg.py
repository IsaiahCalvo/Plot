import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
D=8
def mask(f):
  im=Image.open(f).convert('RGB'); sm=im.resize((im.width//D,im.height//D),Image.BOX)
  a=np.asarray(sm).astype(np.int16); mx=a.max(-1); mn=a.min(-1)
  return ((mx<110)&((mx-mn)<40)).astype(np.float32)
A=mask('cam-img0.png'); B=mask('ac-img0.png')
H=max(A.shape[0],B.shape[0])*2; W=max(A.shape[1],B.shape[1])*2
FA=np.fft.rfft2(A,(H,W))
best=None
for s in np.arange(0.70,1.40,0.01):
  b=np.asarray(Image.fromarray((B*255).astype(np.uint8)).resize((int(B.shape[1]*s),int(B.shape[0]*s)),Image.BILINEAR)).astype(np.float32)/255
  FB=np.fft.rfft2(b,(H,W))
  c=np.fft.irfft2(FA*np.conj(FB),(H,W))
  i=np.unravel_index(np.argmax(c),c.shape); v=c[i]/ (np.sqrt((A**2).sum()*(b**2).sum()))
  dy,dx=i; dy=dy if dy<H//2 else dy-H; dx=dx if dx<W//2 else dx-W
  if best is None or v>best[0]: best=(v,s,dx,dy)
print(best)
v,s,dx,dy=best
# cam_px = ac_px*s + (dx,dy)*D   (full-res)
print('cam = ac*%.4f + (%d,%d)'%(s,dx*D,dy*D))
