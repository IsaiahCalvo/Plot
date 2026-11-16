from PIL import Image, ImageFilter, ImageOps, ImageDraw, ImageChops
import numpy as np
K=3
def fin(im):
    im=im.resize((im.width*K,im.height*K),Image.LANCZOS)
    im=im.filter(ImageFilter.UnsharpMask(radius=2,percent=120,threshold=2))
    return ImageOps.autocontrast(im,cutoff=1)
def comp(lv,raw,x1=1836):
    OX,OY,W,H=640,-985,1260,2100
    sx=1255.67/2200; sy=897.23/1572
    b_=-1700*sy/900.84; c_=1700*(1005.09-683.88-sy*OY)/900.84
    e_=-2380*sx/1261.17; f_=2380*(1247.915+28.777-sx*OX)/1261.17
    ls=raw.transform((W,H),Image.AFFINE,(0,b_,c_,e_,0,f_),resample=Image.BICUBIC,fillcolor=255)
    d=ImageDraw.Draw(ls)
    d.rectangle((0,0,225,700),fill=255); d.rectangle((0,1420,W,H),fill=255)
    part=lv.crop((1012,57,x1,1112)); ls.paste(part,(1012-OX,57-OY))
    return ls.crop((240,40,W,2085))
if __name__=='__main__':
    ref=np.array(Image.open('/mnt/project-files/clickup-rebuilds/31-alpine-learning/work/b02.png').convert('L').resize((1020,2045)),dtype=float)
    a2=Image.open('aimg-002.png').convert('L'); a1=Image.open('aimg-001.png').convert('L')
    T={'id':None,'fv':Image.FLIP_TOP_BOTTOM,'fh':Image.FLIP_LEFT_RIGHT,'r180':Image.ROTATE_180}
    for n1,t1 in T.items():
        for n2,t2 in T.items():
            lv=a2 if t1 is None else a2.transpose(t1); raw=a1 if t2 is None else a1.transpose(t2)
            c=np.array(comp(lv,raw),dtype=float)
            print(n1,n2,round(float(abs(c-ref).mean()),2))
