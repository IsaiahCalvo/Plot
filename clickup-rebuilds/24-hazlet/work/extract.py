# Pull each layout's flattened picture, downsample, and find the colored device icons.
import sys, json, pymupdf as f, numpy as np
from PIL import Image
from scipy import ndimage
D='/mnt/project-files/clickup-rebuilds/24-hazlet/originals'; W='/mnt/project-files/clickup-rebuilds/24-hazlet/work'
Image.MAX_IMAGE_PIXELS=None
out={}
for n in ['beers-street','middle-road','cove-road','sycamore']:
    d=f.open(f'{D}/{n}-layout.pdf'); p=d[0]
    x=p.get_images(full=True)[0][0]; rect=p.get_image_rects(x)[0]
    im=Image.open(f'{W}/{n}-4k.png').convert('RGB')
    a=np.asarray(im).astype(int); r,g,bb=a[...,0],a[...,1],a[...,2]
    mx=a.max(2); mn=a.min(2); sat=mx-mn
    blobs={}
    masks={'purple':(r>150)&(bb>150)&(g<90),'red':(r>180)&(g<60)&(bb<80),'blue':(bb>150)&(r<60)&(g<130)&(g>60),'tan':(r>150)&(g>140)&(bb<165)&(r-bb>30)&(r>=g)&(g>bb),'green':(g>140)&(r<120)&(bb<120)}
    for k,m in masks.items():
        lab,nl=ndimage.label(ndimage.binary_closing(m,iterations=2))
        objs=ndimage.find_objects(lab); L=[]
        for i,sl in enumerate(objs):
            h=sl[0].stop-sl[0].start; w=sl[1].stop-sl[1].start
            area=(lab[sl]==i+1).sum()
            if 50<=w<=120 and 50<=h<=120 and area>1500 and 0.7<w/h<1.4:
                L.append([round((sl[1].start+sl[1].stop)/2),round((sl[0].start+sl[0].stop)/2),w,h,int(area)])
        blobs[k]=L
    out[n]={'size':[im.width,im.height],'pageRect':[rect.x0,rect.y0,rect.x1,rect.y1],'blobs':blobs}
    print(n,{k:len(v) for k,v in blobs.items()})
json.dump(out,open(f'{W}/blobs.json','w'),indent=1)
