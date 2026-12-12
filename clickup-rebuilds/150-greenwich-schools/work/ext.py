import fitz, re, json, math, sys
d=fitz.open(sys.argv[1])
REG={0:(393,124,1580,1545),1:(399,373,1846,1119),2:(360,262,1820,1152)}
COL={(1.0,1.0,0.0):'Y',(0.93,0.0,0.0):'R',(0.0,0.69,0.31):'G',(0.92,0.44,0.05):'O'}
out={}
for p in d:
    x0,y0,x1,y1=REG[p.number]
    circ=[];tri=[];sq=[]
    for dr in p.get_drawings():
        f=dr.get('fill')
        if not f: continue
        k=COL.get(tuple(round(v,2) for v in f))
        if not k: continue
        r=dr['rect']; cx,cy=(r.x0+r.x1)/2,(r.y0+r.y1)/2
        its=dr['items']
        if len(its)==4 and all(i[0]=='c' for i in its): circ.append((k,cx,cy,r.width))
        elif len(its)==3: tri.append((k,cx,cy))
        elif k=='O' and len(its)==4: sq.append((k,cx,cy,r.width))
    tags=[]
    for w in p.get_text('words'):
        if re.fullmatch(r'C-[12R]-\d\d',w[4]): tags.append((w[4],(w[0]+w[2])/2,(w[1]+w[3])/2))
    out[p.number]=dict(circ=circ,tri=tri,sq=sq,tags=tags)
    inn=lambda x,y:x0<x<x1 and y0<y<y1
    print(p.number,'circ in plan',{k:sum(1 for c in circ if c[0]==k and inn(c[1],c[2])) for k in 'YRGO'},'sq',[(round(s[1]),round(s[2]),round(s[3])) for s in sq],'tags',len(tags),'uniq',len(set(t[0] for t in tags)))
json.dump(out,open(sys.argv[2],'w'))
