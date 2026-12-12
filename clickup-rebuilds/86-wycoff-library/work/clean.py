# Takes the three red arrows off the street photo (arrow tips are the camera spots) by diffusion fill.
import numpy as np
from PIL import Image
from scipy import ndimage
im=np.array(Image.open('../originals/layout.png').convert('RGB')).astype(float)
m=(im[...,0]>170)&(im[...,1]<90)&(im[...,2]<90); m[360:,:]=False
mm=ndimage.binary_dilation(m,iterations=3)
out=im.copy(); out[mm]=0; w=(~mm).astype(float)
for _ in range(200):
    num=ndimage.uniform_filter(out*w[...,None],size=(3,3,1)); den=ndimage.uniform_filter(w,size=3)
    fill=num/np.maximum(den,1e-6)[...,None]
    out[mm]=fill[mm]; w=np.where(mm,np.maximum(w,(den>0).astype(float)),w)
Image.fromarray(out.clip(0,255).astype(np.uint8)).save('clean.png')
