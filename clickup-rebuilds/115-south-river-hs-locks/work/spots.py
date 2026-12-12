# Lock (blue circle), hub (red star) and IDF (cyan box) spots from the NEW HS 1/2 pages of the Visio (LibreOffice PDF), matched to their tag text.
import pymupdf as f, json, re, sys
from scipy.optimize import linear_sum_assignment
import numpy as np
d=f.open(sys.argv[1]); out={}
for i,fl in ((6,1),(7,2)):
    p=d[i]; R=f.Rect(570,197,1861,1243)
    c=lambda r:((r.x0+r.x1)/2,(r.y0+r.y1)/2)
    locks=[];hubs=[];idf=[]
    for dr in p.get_drawings():
        F=dr.get('fill'); r=dr['rect']
        if not F or not R.contains(r): continue
        F=tuple(round(v,2) for v in F)
        if F==(0,0,1) and r.width<20: locks.append(c(r))
        elif F==(1,0,0) and r.width<45: hubs.append(c(r))
        elif F==(0,0.69,0.94): idf.append([round(v,1) for v in r])
    words=[(w[4],((w[0]+w[2])/2,(w[1]+w[3])/2)) for w in p.get_text('words')]
    def match(pts,pat):
        lab=[(t,xy) for t,xy in words if re.fullmatch(pat,t)]
        C=np.array([[np.hypot(a[0]-b[1][0],a[1]-b[1][1]) for b in lab] for a in pts])
        r,k=linear_sum_assignment(C)
        res={}
        for a,b in zip(r,k): res[lab[b][0]]=[round(pts[a][0]-R.x0,1),round(pts[a][1]-R.y0,1)]; 
        print(fl,pat,len(pts),len(lab),round(C[r,k].max(),1))
        return res
    out[fl]=dict(w=R.width,h=R.height,locks=match(locks,r'WL-\d-\d\d'),hubs=match(hubs,r'HUB-\d-\d\d'),idf=idf,idfText=[(t,xy) for t,xy in words if re.fullmatch(r'IDF|1\d\d|2\d\d',t) and R.contains(f.Point(*xy))])
json.dump(out,open('spots.json','w'),indent=1)
