import cv2,numpy as np,sys
# raw | before | after for a raw box
def ba(k,x0,y0,x1,y1,out,sc=4,new='new'):
    r=cv2.imread('raw-%s.png'%k)[y0:y1,x0:x1]; W,H=(x1-x0)*sc,(y1-y0)*sc
    r=cv2.resize(r,(W,H),interpolation=cv2.INTER_CUBIC)
    f=lambda p:cv2.resize(cv2.imread('%s-%s.png'%(p,k))[y0*3:y1*3,x0*3:x1*3],(W,H),interpolation=cv2.INTER_AREA)
    bar=np.full((H,6,3),(0,0,255),np.uint8)
    cv2.imwrite(out,np.hstack([r,bar,f('cur'),bar,f(new)]))
if __name__=='__main__':
    a=sys.argv; ba(a[1],*[int(v) for v in a[2:6]],a[6],sc=int(a[7]) if len(a)>7 else 4,new=a[8] if len(a)>8 else 'new')
