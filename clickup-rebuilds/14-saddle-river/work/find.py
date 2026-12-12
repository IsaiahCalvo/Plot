import sys, json, numpy as np, pymupdf as fitz
from scipy import ndimage
PDF='/mnt/project-files/clickup-rebuilds/14-saddle-river/originals/layouts-v5.pdf'
COL={0:{'MB8TSLVR':(176,160,128)},
     1:{'CSD2X2VRU':(192,0,240),'C126WT':(240,192,0),'SHS-3T2':(64,64,64),'A6TW':(80,192,208),'A6TB':(16,96,208),'A2TW':(64,160,64)},
     2:{'C126WT':(240,192,0),'CSD2X2VRU':(192,0,240),'S5TW':(240,96,16)}}
d=fitz.open(PDF); out=[]
for pn,cols in COL.items():
    p=d[pn]; im=p.get_images()[0]; r=p.get_image_rects(im[0])[0]
    pix=fitz.Pixmap(d,im[0]); a=np.frombuffer(pix.samples,dtype=np.uint8).reshape(pix.height,pix.width,pix.n)[:,:,:3].astype(int)
    sx=r.width/pix.width; sy=r.height/pix.height
    for model,c in cols.items():
        dist=np.abs(a-np.array(c)).max(2)
        m=dist<24
        lab,n=ndimage.label(ndimage.binary_closing(m,iterations=2))
        objs=ndimage.find_objects(lab)
        cnt=0
        for i,s in enumerate(objs):
            h=s[0].stop-s[0].start; w=s[1].stop-s[1].start
            area=(lab[s]==i+1).sum()
            if 20<=h<=60 and 20<=w<=60 and area>150:
                cy=(s[0].start+s[0].stop)/2; cx=(s[1].start+s[1].stop)/2
                out.append(dict(page=pn,model=model,px=round(r.x0+cx*sx,2),py=round(r.y0+cy*sy,2),w=w,h=h,area=int(area)))
                cnt+=1
        print(pn,model,cnt,file=sys.stderr)
json.dump(out,open(sys.argv[1],'w'),indent=0)
