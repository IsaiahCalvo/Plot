# diff.py desk.png pdf75.png outprefix  -> lists blobs of ink present in one and not near the other
import sys, numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd
D0=Image.open(sys.argv[1]).convert('L')
sys.path.insert(0,'/tmp/claude-0/walk/bin'); from box import deskbox
BOX=deskbox(sys.argv[1], Image.open(sys.argv[2]).size[0]/Image.open(sys.argv[2]).size[1]); print('deskbox',BOX)
D=D0.crop(BOX)
P=Image.open(sys.argv[2]).convert('L').resize(D.size)
d=np.array(D)<150; p=np.array(P)<150
R=5
dd=nd.binary_dilation(d,iterations=R); pd=nd.binary_dilation(p,iterations=R)
onlyD=d&~pd; onlyP=p&~dd
res=[]
for name,m in (('desk-only',onlyD),('pdf-only',onlyP)):
    m2=nd.binary_dilation(m,iterations=6)
    lab,n=nd.label(m2)
    for sl in nd.find_objects(lab):
        cnt=m[sl].sum()
        if cnt<25: continue
        y0,y1=sl[0].start,sl[0].stop; x0,x1=sl[1].start,sl[1].stop
        res.append((name,cnt,round(x0/D.width,3),round(y0/D.height,3),round(x1/D.width,3),round(y1/D.height,3)))
res.sort(key=lambda r:-r[1])
for r in res[:25]: print(r)
# overlay
rgb=np.stack([np.array(D)]*3,-1).astype(np.uint8)//2+100
rgb[onlyD]=[255,0,0]; rgb[onlyP]=[0,0,255]
Image.fromarray(rgb.astype(np.uint8)).save(sys.argv[3]+'-diff.png')
