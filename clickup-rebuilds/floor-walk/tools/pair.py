# pair.py desk.png pdf75.png out.png x0 y0 x1 y1  (fractions of the paper)
import sys
from PIL import Image
d=Image.open(sys.argv[1]).convert('RGB'); p=Image.open(sys.argv[2]).convert('RGB')
# desk paper box: find via args or default
px0,py0,px1,py1=[float(v) for v in sys.argv[4:8]]
DX0,DY0,DX1,DY1=[int(v) for v in (sys.argv[8].split(',') if len(sys.argv)>8 else '53,46,1327,868'.split(','))]
def crop(im,bx):
    X0,Y0,X1,Y1=bx; W=X1-X0;H=Y1-Y0
    return im.crop((int(X0+px0*W),int(Y0+py0*H),int(X0+px1*W),int(Y0+py1*H)))
a=crop(d,(DX0,DY0,DX1,DY1)); b=crop(p,(0,0,p.width,p.height)).resize(a.size)
out=Image.new('RGB',(a.width,a.height*2+6),'red'); out.paste(a,(0,0)); out.paste(b,(0,a.height+6)); out.save(sys.argv[3])
