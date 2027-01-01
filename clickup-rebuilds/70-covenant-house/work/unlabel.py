import numpy as np, sys
from PIL import Image
from scipy import ndimage
Image.MAX_IMAGE_PIXELS=None
g=np.asarray(Image.open(sys.argv[1])).copy()
m=(g>=85)&(g<=180)
m=ndimage.binary_closing(m,structure=np.ones((9,9)))
lab,n=ndimage.label(m); k=0
for sl in ndimage.find_objects(lab):
  h=sl[0].stop-sl[0].start; w=sl[1].stop-sl[1].start
  if 90<=w<=260 and 25<=h<=90:
    r=g[sl[0].start-4:sl[0].stop+4, sl[1].start-4:sl[1].stop+4]
    r[r>=55]=255; k+=1
g[g>175]=255
Image.fromarray(g).save(sys.argv[2]); print('boxes',k)
