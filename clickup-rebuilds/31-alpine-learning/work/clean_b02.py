"""Alpine B02 (school building sketch): take the speckle and the customer's pen marks off the scan.
Source: originals/alpine-learning-center.pdf image 0 (pdfimages), turned upright (TRANSVERSE) and
cropped (60,130,2140,1620) = sk.png, as mkplans.py did.  Walls, printed fixtures, dashed lines and the
handwritten room numbers and names stay.  Output is the same size as the old b03.png (x3, same finish).
usage: clean_b02.py sk.png out.png"""
import sys
from PIL import Image, ImageFilter, ImageOps
import numpy as np
from scipy import ndimage as nd
K=3
def fin(im):
    im=im.resize((im.width*K,im.height*K),Image.LANCZOS)
    im=im.filter(ImageFilter.UnsharpMask(radius=2,percent=120,threshold=2))
    return ImageOps.autocontrast(im,cutoff=1)
a=np.array(Image.open(sys.argv[1]).convert('L')); out=a.copy()
m=a<200
lab,n=nd.label(m,structure=np.ones((3,3)))
ar=nd.sum(m,lab,range(1,n+1))
# pen ticks and stray marks, by component number (picked by eye on a numbered print)
PEN=[13,17,53,86,87,92,104,105,106,110,118,134,136,145,152,163,168,207,216,312,322,326,344,347,352,355,356,370,379,
     3,5,22,80,83,88,96,100,103,130,137,199,217,234,235,304,316,317,319,327,331,333,340,346,
     416,426,433,437,458,463,508,519,520,538,595,639,643,646,803,816,580,648,
     402,412,413,428,477,486,516,531,532,542,558,588,615,621,641,653,656,685,709,735,743,748,
     679,682,683,686,689,701,706,712,714,719]
big=np.zeros(n+1,bool); big[1:]=ar>=14; big[PEN]=False
keep=nd.binary_dilation(big[lab],iterations=2)
out[~keep]=255                       # speckle and haze off the ground
# the X scribble south of corridor 110, the tail and tick of the struck circle: plain white, clear of every wall
# look 23: the pen crescent and tick under the handwritten 142 (the stall doors south of it are printed plan and stay)
for x0,y0,x1,y1 in [(640,983,699,1052),(640,977,672,983),(243,1289,263,1340),(226,1266,237,1281),
                    (916,632,946,660),(941,620,958,640)]:
    out[y0:y1,x0:x1]=255
# the struck circle is drawn across a printed grate (south west corner): keep only the grate's long straight runs
x0,y0,x1,y1=240,1232,294,1281
s_=a[y0-2:y1+2,x0-30:x1+30]<170
k=nd.binary_opening(s_,np.ones((1,44)))|nd.binary_opening(s_,np.ones((34,1)))
k=nd.binary_dilation(k,iterations=1)[2:-2,30:-30]
o=out[y0:y1,x0:x1]; o[~k]=255
Image.fromarray(out).save(sys.argv[2].replace('.png','-1x.png'))
fin(Image.fromarray(out)).save(sys.argv[2])
