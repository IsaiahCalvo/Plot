import cv2,numpy as np
W='/tmp/claude-0/-home-user/08031956-55ca-59d3-987a-30d741c4eb76/scratchpad/leos/'
FR={'f2':(1815,1598,1518,1115,['ac-036','cam-016']),'f7':(3440,1794,1485,1100,['ac-036','cam-016']),
    'f4':(75,1075,957,974,['ac-015','cam-007','par-000']),'f5':(1403,680,1300,1100,['ac-015','cam-007','par-000'])}
for k,(x0,y0,w,h,srcs) in FR.items():
    for i,s in enumerate(srcs):
        cv2.imwrite(W+'run/%s-s%d.png'%(k,i),cv2.imread(W+'src/%s.png'%s)[y0:y0+h,x0:x0+w])
