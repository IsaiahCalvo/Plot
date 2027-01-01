import cv2, numpy as np
W='/mnt/project-files/clickup-rebuilds/22-noor-addon/work/'
im=cv2.imread(W+'aerial.png'); h,w=im.shape[:2]; k=5000/1249
def P(x,y): return int((x/1.1403-82)*k), int((y/1.1403-224)*k)
regions=[(358,567,461,651),(589,542,709,647),(863,553,985,634),(861,654,970,720),(357,713,475,780),
 (495,525,562,608),(705,565,840,660),(505,680,628,770),(725,720,830,790),
 (553,520,588,568),(748,598,798,658),(760,668,792,708),(763,698,797,745),(556,680,592,725)]
lines=[((461,600),(500,572)),((709,560),(767,590)),((863,634),(790,678)),((861,690),(800,725)),((475,735),(553,690))]
hsv=cv2.cvtColor(im,cv2.COLOR_BGR2HSV)
H,S,V=hsv[...,0].astype(int),hsv[...,1].astype(int),hsv[...,2].astype(int)
b,g,r=[im[...,i].astype(int) for i in range(3)]
color=((H>=15)&(H<=35)&(S>110)) | ((H>=90)&(H<=130)&(S>90)) | (V>215)&(S<40)
reg=np.zeros((h,w),np.uint8)
for x0,y0,x1,y1 in regions:
  a=P(x0,y0); c=P(x1,y1); cv2.rectangle(reg,a,c,255,-1)
mask=(color & (reg>0)).astype(np.uint8)*255
# label boxes (dark gray) inside symbol regions: mask whole symbol rects
for x0,y0,x1,y1 in regions[9:]:
  cv2.rectangle(mask,P(x0,y0),P(x1,y1),255,-1)
for (a,c) in lines: cv2.line(mask,P(*a),P(*c),255,14)
for x0,y0,x1,y1 in regions[:5]:  # callout boxes: mask the frame + text fully
  cv2.rectangle(mask,P(x0-3,y0-3),P(x1+3,y1+3),255,-1)
mask=cv2.dilate(mask,np.ones((9,9),np.uint8))
out=cv2.inpaint(im,mask,9,cv2.INPAINT_TELEA)
cv2.imwrite(W+'aerial-clean.png',out)
cv2.imwrite('/tmp/claude-0/s2/clean-small.png',cv2.resize(out,(2000,int(2000*h/w))))
print(w,h)
