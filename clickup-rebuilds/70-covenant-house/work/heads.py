import numpy as np, math, json, sys
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
im=Image.open(sys.argv[1]).convert('RGB'); b=json.load(open(sys.argv[2])); R=int(sys.argv[3])
def hue(c):
  import colorsys; r,g,bb=[v/255 for v in c]; return colorsys.rgb_to_hsv(r,g,bb)[0]*360
for o in b:
  x,y=o['x'],o['y']
  crop=im.crop((x-R,y-R,x+R,y+R))
  hsv=np.asarray(crop.convert('HSV')).astype(float); a=np.asarray(crop).astype(float)
  H=hsv[...,0]*360/255; S=hsv[...,1]/255; V=hsv[...,2]/255
  yy,xx=np.mgrid[-R:R,-R:R]; d=np.hypot(xx,yy)
  h0=hue(o['col']); dh=np.minimum(abs(H-h0),360-abs(H-h0))
  m=(dh<14)&(S>0.15)&(S<0.75)&(V>0.6)&(d>o['w']*0.45)
  from scipy import ndimage
  m=ndimage.binary_opening(m,structure=np.ones((5,5)))
  lab,n=ndimage.label(m)
  ring=(d<o['w']*0.8)
  keep=set(np.unique(lab[ring&m]))-{0}
  m=np.isin(lab,list(keep))
  deg=None
  if m.sum()>1500:
    deg=round(math.degrees(math.atan2(xx[m].mean(),-yy[m].mean()))%360)
  o['deg2']=deg; o['n2']=int(m.sum())
  print(o['i'],o['col'],o.get('deg'),'->',deg,int(m.sum()))
json.dump(b,open(sys.argv[2],'w'))
