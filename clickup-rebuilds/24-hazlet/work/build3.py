import cv2,numpy as np,sys
sys.path.insert(0,'.')
import clean3
ALL=[(190,770,515,1030),(150,1110,505,1380),(50,1640,510,1770),(50,2030,500,2170),(100,2420,500,2560),(60,2840,520,2970),
(1345,3075,1800,3215),(1940,2950,2050,3365),(2400,2960,2500,3365),(2700,2810,3010,2900),(3515,3070,3900,3180),(3520,3815,3900,3935),
(3505,4500,3720,4610),(225,3650,335,4160),(1770,4230,1870,4550),(2290,4215,2400,4540),(2505,4540,2600,4890),
(590,400,790,500),(660,510,760,600),(1110,640,1215,725),(1050,2790,1100,2845),(1340,2995,1400,3080)]
KEEP=[((1345,560,1650,765),'v'),((1322,1590,1620,1800),'Vv'),((1340,1940,1690,2180),'v'),((1350,2700,1690,2830),''),((1030,2995,1400,3080),'V'),
((1745,3300,1800,3740),'H'),((1090,4190,1500,4640),'Hhv'),((2660,4490,3060,4570),'Hv'),((1005,375,1425,485),'V')]
def syc(out,g):
    for (x0,y0,x1,y1) in ALL: out[y0:y1,x0:x1]=255
    D=(out<200).astype(np.uint8); Dc=cv2.morphologyEx(D,cv2.MORPH_CLOSE,np.ones((5,5),np.uint8))
    WH=cv2.dilate(cv2.morphologyEx(Dc,cv2.MORPH_OPEN,np.ones((1,60),np.uint8)),np.ones((7,1),np.uint8))
    WV=cv2.dilate(cv2.morphologyEx(Dc,cv2.MORPH_OPEN,np.ones((60,1),np.uint8)),np.ones((1,7),np.uint8))
    for (x0,y0,x1,y1),f in KEEP:
        r=out[y0:y1,x0:x1]; d=D[y0:y1,x0:x1]
        k=np.zeros_like(d)
        if 'H' in f: k|=WH[y0:y1,x0:x1]
        if 'V' in f: k|=WV[y0:y1,x0:x1]
        n,lab,st,_=cv2.connectedComponentsWithStats(d,connectivity=8)
        for i in range(1,n):
            w,h=st[i,2],st[i,3]
            if ('v' in f and w<=8 and 12<=h<=50) or ('h' in f and h<=8 and 12<=w<=50): k[lab==i]=1
        r[k==0]=255
    for (x0,y0,x1,y1) in [(1325,4380,1362,4600),(1300,4085,1400,4135)]: out[y0:y1,x0:x1]=255
    return out
def beers(out,g):
    out[235:610,3100:4000]=255   # the two title lines the source cuts at its right edge
    return out
def mid(out,g):
    return np.clip(out*(255.0/190.0),0,255)   # corridor shade (200 to 225) to paper
POST={'middle-road':mid,'sycamore':syc,'beers-street':beers}
for n in sys.argv[1:]:
    o=clean3.run(n,POST.get(n))
    cv2.imwrite(f'/mnt/project-files/clickup-rebuilds/24-hazlet/plans3/{n}-clean.jpg',cv2.cvtColor(o,cv2.COLOR_GRAY2BGR),[cv2.IMWRITE_JPEG_QUALITY,90])
