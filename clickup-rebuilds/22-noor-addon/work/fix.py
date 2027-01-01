import cv2, numpy as np
W='/mnt/project-files/clickup-rebuilds/22-noor-addon/work/'
im=cv2.imread(W+'aerial-clean.png'); h,w=im.shape[:2]; m=np.zeros((h,w),np.uint8)
for (x0,y0,x1,y1) in [(470,440,570,485),(860,405,905,440),(535,620,585,642),(920,620,1000,660)]:
  cv2.rectangle(m,(int(x0*2.5),int(y0*2.5)),(int(x1*2.5),int(y1*2.5)),255,-1)
out=cv2.inpaint(im,m,9,cv2.INPAINT_TELEA); cv2.imwrite(W+'aerial-clean.png',out)
cv2.imwrite('/tmp/claude-0/s2/c2.png',cv2.resize(out[900:1800,1100:2700],(1067,600)))
