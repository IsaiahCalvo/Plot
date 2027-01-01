import cv2,numpy as np,sys
def tile(k,x0,y0,x1,y1,out,cur='cur',both=True,scale=3):
    c=cv2.imread('%s-%s.png'%(cur,k))[y0*3:y1*3,x0*3:x1*3]
    if scale!=3: c=cv2.resize(c,None,fx=scale/3,fy=scale/3,interpolation=cv2.INTER_AREA)
    if both:
        r=cv2.imread('raw-%s.png'%k)[y0:y1,x0:x1]; r=cv2.resize(r,(c.shape[1],c.shape[0]),interpolation=cv2.INTER_CUBIC)
        c=np.hstack([r,np.full((c.shape[0],8,3),(0,0,255),np.uint8),c])
    cv2.imwrite(out,c)
if __name__=='__main__':
    a=sys.argv; tile(a[1],int(a[2]),int(a[3]),int(a[4]),int(a[5]),a[6],cur=a[7] if len(a)>7 else 'cur',both=(a[8]!='0') if len(a)>8 else True,scale=float(a[9]) if len(a)>9 else 3)
