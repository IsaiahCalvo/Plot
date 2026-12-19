import numpy as np, json, math, sys
from PIL import Image
from scipy import ndimage
Image.MAX_IMAGE_PIXELS=None
B=json.load(open('blobs.json'))
COL={'R':(230,0,62),'O':(242,99,17),'P':(205,0,252)}
CH={'R':1,'O':2,'P':1}
HUE={'R':344,'O':22,'P':289}
A=float(sys.argv[1]) if len(sys.argv)>1 else 0.48
for f,items in B.items():
    im=Image.open(f+'.jpeg').convert('RGB')
    a=np.asarray(im).astype(np.float32)
    hsv=np.asarray(im.convert('HSV')).astype(np.float32)
    h=hsv[...,0]*360/255; s=hsv[...,1]
    H,Wd=s.shape
    out=a.copy(); fill=np.zeros((H,Wd),bool)
    for it in items:
        if it['w']>75 and f!='outside': continue
        w=it['w'];x,y=it['x'],it['y'];k=it['k'];c=np.array(COL[k],np.float32)
        R=int(w*6.5); y0,x0=max(0,y-R),max(0,x-R); y1,x1=min(H,y+R),min(Wd,x+R)
        yy,xx=np.mgrid[y0:y1,x0:x1]; rr=np.hypot(xx-x,yy-y)
        dh=np.abs(((h[y0:y1,x0:x1]-HUE[k])+180)%360-180)
        m=(dh<18)&(s[y0:y1,x0:x1]>45)
        m=ndimage.binary_closing(m,np.ones((5,5)))
        lab,n=ndimage.label(m|(rr<0.8*w))
        cm=lab==lab[y-y0,x-x0]
        cm=ndimage.binary_dilation(cm,iterations=3)&(rr<R)
        sub=a[y0:y1,x0:x1]
        if f=='outside':
            un=(sub-A*c)/(1-A)
        else:
            g=(sub[...,CH[k]]-A*c[CH[k]])/(1-A)
            un=np.repeat(g[...,None],3,-1)
        if f!='outside':
            ring=ndimage.binary_dilation(cm,iterations=25)&~ndimage.binary_dilation(cm,iterations=8)
            pap=np.median(sub[...,1][ring]); med=np.median(un[...,0][cm&(rr>w)])
            un=un*(pap/max(med,1))
        o=out[y0:y1,x0:x1]
        o[cm]=np.clip(un[cm],0,255)
        band=cm&~ndimage.binary_erosion(cm,iterations=7)
        bad=cm&((un.min(-1)<-30)|(un.max(-1)>285))
        fl=(rr<0.78*w)|bad|band
        fl[(yy>=y+0.5*w)&(yy<y+1.55*w)&(np.abs(xx-x)<1.05*w)]=True
        fill[y0:y1,x0:x1]|=fl
    fill=ndimage.binary_dilation(fill,iterations=3)
    idx=ndimage.distance_transform_edt(fill,return_distances=False,return_indices=True)
    out=out[idx[0],idx[1]]
    o=Image.fromarray(out.astype(np.uint8))
    o.save(f+'-clean.jpg',quality=92)
    o.resize((o.width//5,o.height//5)).save('/tmp/claude-0/-home-user/4744babf-c125-5966-bad9-1627dfb4bc20/scratchpad/c-'+f+'.png')
    print(f,'ok')
