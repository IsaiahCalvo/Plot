import sys, pymupdf, math
pdf=sys.argv[1]; pn=int(sys.argv[2]); box=[float(x) for x in sys.argv[3].split(',')] if len(sys.argv)>3 else None
d=pymupdf.open(pdf); p=d[pn-1]; R=p.rotation_matrix
out=[]
for g in p.get_drawings():
    if g.get('fill') is None: continue
    r=g['rect']*R
    if not (5<r.width<16 and 5<r.height<16): continue
    pts=set()
    for it in g['items']:
        if it[0]=='l':
            for q in (it[1],it[2]): q=q*R; pts.add((round(q.x),round(q.y)))
        elif it[0]=='qu' or it[0]=='re' or it[0]=='c': pts.add(('x',len(pts)));pts.add(('y',len(pts)));pts.add(('z',len(pts)));pts.add(('w',len(pts)))
    if len(pts)!=3: continue
    cx=(r.x0+r.x1)/2; cy=(r.y0+r.y1)/2
    if box and not (box[0]<cx<box[2] and box[1]<cy<box[3]): continue
    out.append((round(cx),round(cy),round(r.width,1),round(r.height,1)))
for o in sorted(set(out)): print(o)
ws=[(pymupdf.Rect(w[:4])*R,w[4]) for w in p.get_text('words')]
print([ (t,round(r.x0),round(r.y0)) for r,t in ws if t in('WAP',)])
