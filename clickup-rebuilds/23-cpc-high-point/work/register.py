# Find the similarity transform from each building's picture on the LENS design page to the architect's vector page.
import pymupdf as fitz, numpy as np, cv2, json, sys
O='/mnt/project-files/clickup-rebuilds/23-cpc-high-point/originals/'
OUT='/tmp/claude-0/reg/'
import os; os.makedirs(OUT,exist_ok=True)
des=fitz.open(O+'lens-design.pdf')[0]; arch=fitz.open(O+'cpc-behavioral.pdf')
B={'hs1':([598,188,1386,609],2),'res1':([71,592,779,1188],4),'annex':([1714,651,2165,1243],0),'admin':([1242,1015,1770,1546],1)}
ZD=3.0; ZA=1.0
res={}
for k,(clip,pn) in B.items():
    a=des.get_pixmap(matrix=fitz.Matrix(ZD,ZD),clip=fitz.Rect(clip),colorspace=fitz.csGRAY)
    A=np.frombuffer(a.samples,np.uint8).reshape(a.height,a.width)
    b=arch[pn].get_pixmap(matrix=fitz.Matrix(ZA,ZA),colorspace=fitz.csGRAY)
    Bm=np.frombuffer(b.samples,np.uint8).reshape(b.height,b.width)
    orb=cv2.ORB_create(8000)
    ka,da=orb.detectAndCompute(255-A if False else A,None); kb,db=orb.detectAndCompute(Bm,None)
    m=cv2.BFMatcher(cv2.NORM_HAMMING).knnMatch(da,db,k=2)
    good=[x for x,y in (p for p in m if len(p)==2) if x.distance<0.8*y.distance]
    src=np.float32([ka[g.queryIdx].pt for g in good]); dst=np.float32([kb[g.trainIdx].pt for g in good])
    M,inl=cv2.estimateAffinePartial2D(src,dst,method=cv2.RANSAC,ransacReprojThreshold=4,maxIters=20000)
    n=int(inl.sum()) if inl is not None else 0
    s=np.hypot(M[0,0],M[1,0]); ang=np.degrees(np.arctan2(M[1,0],M[0,0]))
    print(k,len(good),'inliers',n,'scale',round(s,4),'angle',round(ang,2))
    # overlay check
    warped=cv2.warpAffine(A,M,(Bm.shape[1],Bm.shape[0]),borderValue=255)
    ov=cv2.merge([Bm,warped,Bm]); cv2.imwrite(OUT+k+'.png',cv2.resize(ov,None,fx=0.5,fy=0.5))
    # page-point transform: design pt -> arch pt.  design px = (pt-clip0)*ZD ; arch pt = px/ZA
    res[k]={'M':M.tolist(),'clip':clip,'zd':ZD,'za':ZA,'page':pn,'inliers':n}
json.dump(res,open(sys.argv[1],'w'),indent=1)
