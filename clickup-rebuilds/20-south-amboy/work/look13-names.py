# South Amboy look pass 13: wipeout boxes and retyped names for B03 and B04, from boxes measured in the backdrop's own
# pixels (plans-ms-hs-bg6.pdf picture, 7492 x 6421) against the customer's Survey picture (ms-hs-wireless-lock-layout.pdf).
# Prints the `shape wipeout` boxes and writes names-B03.json / names-B04.json for look13-addnames.py.
# usage: sa_names.py <bg6 picture.png> <out folder>
import sys, json, numpy as np
from PIL import Image, ImageFont
Image.MAX_IMAGE_PIXELS=None
bg=np.array(Image.open(sys.argv[1]).convert('L')); out=sys.argv[2]
K=0.375*42.56818181818181/2809.5       # Sheet inches per backdrop pixel (both Sheets print the picture at the same size)
ORG={'B03':(2.708939393939395,-14.326893939393935),'B04':(-11.84674242424242,-13.119318181818176)}
F='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
def width(t,px): return ImageFont.truetype(F,1000).getlength(t)*px/1000
def fit(t,w): return w/width(t,1)
def perim(x0,y0,x1,y1):
    r=np.concatenate([bg[y0,x0:x1],bg[y1,x0:x1],bg[y0:y1,x0],bg[y0:y1,x1]]); return int((r<128).sum())
W=[]; N={'B03':[],'B04':[]}
def wipe(sheet,name,x0,y0,x1,y1):
    ox,oy=ORG[sheet]; W.append((sheet,name,round(ox+x0*K,3),round(oy+y0*K,3),round((x1-x0)*K,3),round((y1-y0)*K,3),perim(x0,y0,x1,y1)))
def name(sheet,text,x,base,px):
    ox,oy=ORG[sheet]; N[sheet].append({'text':text,'x':round(ox+x*K,3),'y':round(oy+base*K,3),'pt':round(px*K*72,2),'face':'bold','family':'verdana','color':'#737373'})
# B04
wipe('B04','323',4193,3741,4307,3789);  p=fit('323',4305-4197); name('B04','323',4197,3785,p)
wipe('B04','Vocal',3826,3881,4049,3944); p=fit('Vocal',4045-3830); name('B04','Vocal',3830,3940,p)
wipe('B04','Sci. (223)',4748,4531,4902,4607); p=fit('Sci',4897-4752); name('B04','Sci.',4752,4602,p)
wipe('B04','Sci. (224)',5248,5281,5399,5342); p=fit('Sci.',5395-5252); name('B04','Sci.',5252,5338,p)
wipe('B04','ria (Cafeteria)',3398,4946,3576,5044); name('B04','Cafeteria',3412,5040,58)
# B03
p=fit('Nurse',1137-1025); name('B03','Nurse',1025,3345,p)
ox,oy=ORG['B03']   # the wall east of the name leans, so its white patch is a four-sided outline that keeps 3 px off the wall
print('B03 Nurse wipeout points:',' '.join('%.3f,%.3f'%(ox+x*K,oy+y*K) for x,y in [(1019,3316),(1132,3316),(1148,3348),(1019,3348)]))
wipe('B03','H / E of Home Econ. at the match edge',3712,4425,3745,4585)
json.dump(N['B03'],open(out+'/names-B03.json','w'),indent=1); json.dump(N['B04'],open(out+'/names-B04.json','w'),indent=1)
for w in W: print(w)
for s in N:
    for n in N[s]: print(s,n)
