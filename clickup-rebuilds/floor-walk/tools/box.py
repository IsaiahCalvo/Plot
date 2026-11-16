import numpy as np
from PIL import Image
def deskbox(path, ratio=None):
    im=np.array(Image.open(path).convert('RGB')).astype(int)
    R,G,B=im[...,0],im[...,1],im[...,2]
    canvas=(B-R==2)&(R>=225)&(R<=250)&(abs(G-R)<=1)
    xs=[];ys=[]
    for y in range(250,700,25):
        row=canvas[y]; x=45
        while x<700 and not row[x]: x+=1
        while x<1335 and row[x]: x+=1
        xr=1334
        while xr>700 and not row[xr]: xr-=1
        while xr>x and row[xr]: xr-=1
        xs.append((x,xr+1))
    x0=int(np.median([a for a,b in xs])); x1=int(np.median([b for a,b in xs]))
    col=canvas[:,(x0+x1)//2]; y=30
    while y<300 and not col[y]: y+=1
    while y<900 and col[y]: y+=1
    y0=y
    if ratio is None:
        y1=y0+1
        while y1<905 and not col[y1]: y1+=1
    else: y1=int(round(y0+(x1-x0)/ratio))
    return (x0,y0,x1,y1)
if __name__=='__main__':
    import sys
    r=None
    if len(sys.argv)>2:
        w,h=Image.open(sys.argv[2]).size; r=w/h
    print(','.join(map(str,deskbox(sys.argv[1],r))))
