import sys, pymupdf, math
pdf=sys.argv[1]; pages=[int(x) for x in sys.argv[2:]]
d=pymupdf.open(pdf)
for pn in pages:
    p=d[pn-1]; R=p.rotation_matrix
    words=[(pymupdf.Rect(w[:4])*R, w[4]) for w in p.get_text('words')]
    marks=[((r.x0+r.x1)/2,(r.y0+r.y1)/2,t) for r,t in words if t in('(N)','(E)','(R)')]
    segs=[]
    for g in p.get_drawings():
        if len(g['items'])!=1 or g['items'][0][0]!='l': continue
        a=g['items'][0][1]*R; b=g['items'][0][2]*R
        w=abs(a.x-b.x); h=abs(a.y-b.y)
        L=math.hypot(w,h)
        if 14.5<L<16 and (abs(min(w,h)-6.8)<0.6 and abs(max(w,h)-13.6)<0.8): segs.append((a,b))
    out=set()
    for i,(a,b) in enumerate(segs):
        for (c,e) in segs[i+1:]:
            for u in (a,b):
                for v in (c,e):
                    if abs(u.x-v.x)<0.3 and abs(u.y-v.y)<0.3:
                        o1=b if u is a else a; o2=e if v is c else c
                        if math.hypot(o1.x-o2.x,o1.y-o2.y)>10:
                            cx=(u.x+o1.x+o2.x)/3; cy=(u.y+o1.y+o2.y)/3
                            m=min(marks,key=lambda m: math.hypot(m[0]-cx,m[1]-cy))
                            out.add((round(cx),round(cy),m[2],round(math.hypot(m[0]-cx,m[1]-cy))))
    print('PAGE',pn,len(out))
    for o in sorted(out): print(o)
