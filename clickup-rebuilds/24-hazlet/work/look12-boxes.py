import cv2,numpy as np,sys,json
D='/mnt/project-files/clickup-rebuilds/24-hazlet/plans3/'
SY=[ # x0,y0,x1,y1 (exclusive) on sycamore-plain1.png
 (870,120,1620,305),(1375,300,1620,2720),
 (1660,2680,2880,2880),(1660,2880,2590,3325),
 (3010,2160,3130,2890),(400,3095,522,3172),(150,3440,312,4720),
 (880,4262,940,4425),(880,4445,940,4545),(880,4565,940,4720),
 (980,4262,1040,4425),(980,4445,1040,4545),(980,4565,1040,4720),
 (2000,4265,2195,4730),(2440,4226,2590,4800),(3000,4895,3090,5010),
 (892,410,960,1390),(892,1475,962,3370),(908,3370,962,3758),(610,3095,892,3180),
 (905,3758,3022,3838),
 (3022,2968,3100,3285),(3022,3410,3100,3890),(3025,3890,3098,4690),(3030,4690,3090,4840),
 (888,3915,945,4195),(990,3915,1030,4195),
]
MR=[(603,2401,618,2407),(655,2396,1326,2431),(1293,2396,1326,2461),(1362,2394,1654,2434),(1362,2394,1395,2461),(1614,2394,1654,2450),(1596,2438,1676,2500),
 (712,2472,762,2574),(762,2472,900,2489),(760,2428,862,2461),(762,2519,872,2537),
 (1130,2472,1219,2548),(1185,2441,1230,2461)]
which=sys.argv[1]
name={'sy':'sycamore','mr':'middle-road'}[which]; B={'sy':SY,'mr':MR}[which]
a=cv2.imread(D+name+'-plain1.png',cv2.IMREAD_UNCHANGED); assert a.ndim==2
out=a.copy()
for x0,y0,x1,y1 in B: out[y0:y1,x0:x1]=255
if which=='mr': # left arrow head sits on the word Door 3: whiten the thick stroke only
    r=(596,2372,662,2470); d=(a[r[1]:r[3],r[0]:r[2]]<170).astype(np.uint8)
    t=cv2.morphologyEx(d,cv2.MORPH_OPEN,np.ones((11,11),np.uint8)); t2=cv2.dilate(t,np.ones((7,7),np.uint8))
    t=cv2.dilate(t,np.ones((3,3),np.uint8)); cut=2404-r[1]; t[cut:]=t2[cut:]; t[:cut,:614-r[0]]=0; t[:2396-r[1],:634-r[0]]=0  # text rows: stroke only, no spread; the D and first o stay whole
    sub=out[r[1]:r[3],r[0]:r[2]]; sub[t>0]=255
cv2.imwrite(name+'-plain2.png',out)
pv=cv2.cvtColor(a,cv2.COLOR_GRAY2BGR)
for x0,y0,x1,y1 in B: cv2.rectangle(pv,(x0,y0),(x1-1,y1-1),(0,0,255),2)
cv2.imwrite(name+'-pv.png',pv)
