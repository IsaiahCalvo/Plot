# Plans only: crop off the legends, paint the camera/door markup (saturated colours) to white.
from PIL import Image; import numpy as np
for n,box in (('print1',(0,0,690,1018)),('print2',(0,345,747,1044))):
    im=Image.open(f'../originals/{n}.png').convert('RGB').crop(box)
    a=np.asarray(im).astype(int); mx=a.max(2); mn=a.min(2)
    sat=((mx-mn)>120)&(mn<200)
    # grow the mask a little to take anti-aliased edges
    from scipy.ndimage import binary_dilation
    sat=binary_dilation(sat,iterations=1)
    a[sat]=255
    im=Image.fromarray(a.astype('uint8')).resize((box[2]*3-box[0]*3,(box[3]-box[1])*3),Image.LANCZOS)
    im.save(f'clean-{n}.png'); print(n,im.size,int(sat.sum()))
