from PIL import Image, ImageFilter, ImageOps
K=3
def fin(im,name):
    im=im.resize((im.width*K,im.height*K),Image.LANCZOS)
    im=im.filter(ImageFilter.UnsharpMask(radius=2,percent=120,threshold=2))
    im=ImageOps.autocontrast(im,cutoff=1)
    im.save(name,optimize=True); print(name,im.size)
lv=Image.open('lv.png').convert('L')
raw=Image.open('aimg-001.png').convert('L')
# B01 ground: LV X 200..1010, Y 560..1485
fin(lv.crop((200,560,1010,1485)),'b01.png')
# B02 composite
OX,OY,W,H=640,-985,1260,2100
sx=1255.67/2200; sy=897.23/1572
b_=-1700*sy/900.84; c_=1700*(1005.09-683.88-sy*OY)/900.84
e_=-2380*sx/1261.17; f_=2380*(1247.915+28.777-sx*OX)/1261.17
ls=raw.transform((W,H),Image.AFFINE,(0,b_,c_,e_,0,f_),resample=Image.BICUBIC,fillcolor=255)
from PIL import ImageDraw
d=ImageDraw.Draw(ls)
d.rectangle((0,0,225,700),fill=255)          # LS-002 occupancy table
d.rectangle((0,1420,W,H),fill=255)           # LS-002 sheet border and notes south of the building
part=lv.crop((1012,57,1836,1112))
ls.paste(part,(1012-OX,57-OY))
ls=ls.crop((240,40,W,2085))
fin(ls,'b02.png')
sk=Image.open('sk-V.png').convert('L')
fin(sk.crop((60,130,2140,1620)),'b03.png')
