"""Manchester Phase 3 backdrops, look pass 20: the Visio's own pictures (ac-diagram-len-edits.vsdx,
visio/media/image1.bmp lower, image2.bmp upper), enlarged 4x smoothly with the greys kept.
No threshold and no sharpening: the first build's hard threshold turned the small room names to blots.
A mild gamma darkens the thin grey lines so they print. Same pixel size as the first build, so each
Sheet's box, crop and Device spots stay.   usage: mkplans_look20.py <media dir> <out dir>"""
import sys
from PIL import Image
S,W=sys.argv[1],sys.argv[2]
for src,name in (('image1.bmp','lower'),('image2.bmp','upper')):
    im=Image.open(S+'/'+src).convert('L')
    big=im.resize((im.width*4,im.height*4),Image.LANCZOS)
    big=big.point(lambda v:round(255*(v/255)**1.7))
    big.save(W+'/'+name+'.png'); print(name,big.size)
