from PIL import Image, ImageDraw
import numpy as np
from scipy import ndimage
Image.MAX_IMAGE_PIXELS=None
X0,Y0=640,900
im=Image.open('img-000.jpg').crop((X0,Y0,7000,7700))
a=np.asarray(im)
mx=a.max(-1);mn=a.min(-1);sat=(mx.astype(np.int16)-mn)
col=ndimage.binary_dilation(sat>40,iterations=4)
g=np.asarray(im.convert('L')).copy()
marks=[(4494,2083),(2463,2128),(2741,3375),(1929,5482),(3772,3307),(1908,3846),(2775,4395),(1838,4239),(2292,3836),(2448,4409),(3407,3230),(2070,3935),(3453,3157)]
zone=Image.new('L',im.size,0);d=ImageDraw.Draw(zone)
for x,y in marks:
  x-=X0;y-=Y0
  d.ellipse((x-270,y-270,x+270,y+270),fill=255)
  d.rectangle((x-260,y,x+260,y+330),fill=255)
for p,q in [((2016,4300),(2560,4900)),((2760,4660),(2600,4900))]:
  d.line((p[0]-X0,p[1]-Y0,q[0]-X0,q[1]-Y0),fill=128,width=70)
d.ellipse((2580-X0-90,4870-Y0-90,2580-X0+90,4870-Y0+90),fill=128)
d.rectangle((2530-X0,4310-Y0,2770-X0,4360-Y0),fill=128)
def zr(x0,y0,x1,y1):
  f=lambda zx,zy:((zx+500)*2+640-X0,(zy+500)*2+900-Y0)
  d.rectangle((*f(x0,y0),*f(x1,y1)),fill=200)
for r in [(800,720,940,785),(1000,760,1150,820),(70,1030,180,1092),(285,1025,415,1088),(130,1080,280,1182),(440,1150,578,1212),(35,1225,160,1287),(345,1310,472,1377),(600,1340,625,1365),(775,815,800,840),(400,55,550,125)]:
  zr(*r)
f=lambda zx,zy:((zx+500)*2+640-X0,(zy+500)*2+900-Y0)
d.line((*f(565,1405),*f(505,1515)),fill=200,width=40)
z=np.asarray(zone)
flat=(g>=95)&(g<=200)&(sat<=40)
flat=ndimage.binary_opening(flat,structure=np.ones((25,25)))
flat=ndimage.binary_dilation(flat,iterations=5)&(g>60)
bm=(np.abs(g.astype(np.int16)-138)<22)&(sat<40)
bm=ndimage.binary_opening(bm,structure=np.ones((7,7)))
bm=ndimage.binary_closing(bm,structure=np.ones((31,31)))
lab,n=ndimage.label(bm)
box=np.zeros_like(bm)
for sl in ndimage.find_objects(lab):
  h=sl[0].stop-sl[0].start; w=sl[1].stop-sl[1].start
  if 120<=w<=420 and 40<=h<=150:
    box[max(0,sl[0].start-8):sl[0].stop+8, max(0,sl[1].start-8):sl[1].stop+8]=True
flat=flat|(box&(g>60))
kill=col|((z==255)&flat)|((z==128)&(g>20))|((z==200)&(g>40))
g[kill]=255
o=Image.fromarray(g)
o=o.resize((o.width//2,o.height//2),Image.LANCZOS)
o.save('plan-clean.png')
o.resize((o.width//4,o.height//4)).save('plan-clean-small.png')
o.crop((500,500,1700,2100)).save('plan-clean-zoom.png')
print('ok')
