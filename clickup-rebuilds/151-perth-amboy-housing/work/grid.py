import fitz, sys
from PIL import Image, ImageDraw
pn=int(sys.argv[1]); x0,y0,x1,y1=map(float,sys.argv[2].split(',')); step=float(sys.argv[3]); dpi=int(sys.argv[4]); out=sys.argv[5]
d=fitz.open('orig/layout.pdf'); p=d[pn]; s=dpi/72
pm=p.get_pixmap(dpi=dpi,clip=fitz.Rect(x0,y0,x1,y1)); im=Image.frombytes('RGB',(pm.w,pm.h),pm.samples); dr=ImageDraw.Draw(im)
x=x0- x0%step + step
while x<x1:
    X=(x-x0)*s; dr.line([(X,0),(X,im.height)],fill=(255,0,0),width=1); dr.text((X+2,2),str(int(x)),fill=(255,0,0)); x+=step
y=y0- y0%step + step
while y<y1:
    Y=(y-y0)*s; dr.line([(0,Y),(im.width,Y)],fill=(0,160,0),width=1); dr.text((2,Y+2),str(int(y)),fill=(0,160,0)); y+=step
im.save(out)
