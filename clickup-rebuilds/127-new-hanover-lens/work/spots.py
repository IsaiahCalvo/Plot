import fitz,json,re,sys,math
from scipy.optimize import linear_sum_assignment
import numpy as np
d=fitz.open(sys.argv[1]); out={}
for i,p in enumerate(d):
    big=[x for x in p.get_images(full=True) if x[2]>2000][0]
    R=p.get_image_rects(big[0])[0]
    def rects(x):
        s=[]
        for r in p.get_image_rects(x):
            if R.contains(r) and not any(abs(r.x0-q.x0)<1 and abs(r.y0-q.y0)<1 for q in s): s.append(r)
        return s
    st=rects(25); ldb=rects(27)
    words=[(w[4],fitz.Rect(w[:4])) for w in p.get_text('words') if R.contains(fitz.Rect(w[:4]))]
    def assign(syms,pat):
        tags=[]
        for t,r in words:
            if re.fullmatch(pat,t) and not any(t==u and abs(r.x0-q.x0)<3 for u,q in tags): tags.append((t,r))
        c=lambda r:((r.x0+r.x1)/2,(r.y0+r.y1)/2)
        C=np.array([[math.dist(c(a),c(b)) for b in syms] for _,a in tags])
        ri,ci=linear_sum_assignment(C)
        return [{'tag':tags[a][0],'x':c(syms[b])[0],'y':c(syms[b])[1],'d':round(C[a,b])} for a,b in zip(ri,ci)]
    res=assign(st,r'ST-[EI]-\d+')+assign(ldb,r'LDB-\d+')
    other={t:[(r.x0+r.x1)/2,(r.y0+r.y1)/2] for t,r in words if t in('EXP','ATS','HEADEND','IP')}
    out[i]={'img':big[0],'rect':list(R),'devs':res,'other':other}
    print(i,len(st),len(ldb),res,other)
json.dump(out,open(sys.argv[2],'w'),indent=1)
