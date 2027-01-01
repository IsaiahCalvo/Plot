# Sewell School map: the owner's red problem-area circles whitened, title band kept off, upscaled 3x for print.
from PIL import Image
import numpy as np
im=np.array(Image.open('../originals/floorplan.png').convert('RGB')).astype(int)
r,g,b=im[...,0],im[...,1],im[...,2]
red=(r>150)&(g<120)&(b<120)
im[red]=255
out=Image.fromarray(im.astype('uint8')).crop((0,70,792,612))
out=out.resize((out.width*3,out.height*3),Image.LANCZOS)
out.save('plan.png',dpi=(300,300)); print(out.size, red.sum())
