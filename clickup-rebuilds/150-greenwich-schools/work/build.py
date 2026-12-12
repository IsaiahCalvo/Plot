import json, math, re, collections, sys
raw=json.load(open(sys.argv[1]))
REG={0:(393,124,1580,1545),1:(399,373,1846,1119),2:(360,262,1820,1152)}
BOX={0:(3.043,-0.017,0.01329,'B01','MDF, Nehaunsey Middle School'),1:(-4.46,-1.955,0.017691,'B02','MDF, Broad Street Elementary School'),2:(-3.812,-1.151,0.017786,'B03','MDF, Broad Street Elementary School')}
BLK={'Y':'Verkada CM42','R':'Verkada CD43-E','G':'Verkada CP52-E','O':'Verkada CH53-E'}
rows=[];report=[]
for pn in ('0','1','2'):
    v=raw[pn]; x0,y0,x1,y1=REG[int(pn)]; bx,by,pi,sh,cl=BOX[int(pn)]
    inn=lambda x,y:x0<x<x1 and y0<y<y1
    def dd(lst):
        o=[]
        for c in lst:
            if not inn(c[1],c[2]): continue
            if any(c[0]==q[0] and abs(c[1]-q[1])<3 and abs(c[2]-q[2])<3 for q in o): continue
            o.append(c)
        return o
    circ=dd(v['circ']); tri=dd(v['tri'])
    # orange multisensor: centre of its triangles cluster (square symbol made of 4 triangles)
    ors=[t for t in tri if t[0]=='O']
    circ=[c for c in circ if c[0]!='O']
    if ors:
        cx=sum(t[1] for t in ors)/len(ors); cy=sum(t[2] for t in ors)/len(ors); circ.append(['O',cx,cy,14])
    ntri=collections.Counter()
    for t in tri:
        if t[0]=='O': continue
        best=min((c for c in circ if c[0]==t[0]),key=lambda c:math.hypot(c[1]-t[1],c[2]-t[2]))
        ntri[id(best)]+=1
    tags=[]; seen=set()
    for t in v['tags']:
        if not inn(t[1],t[2]) or t[0] in seen: continue
        seen.add(t[0]); tags.append(t)
    # greedy nearest pairing
    pairs=sorted(((math.hypot(c[1]-t[1],c[2]-t[2]),i,j) for i,t in enumerate(tags) for j,c in enumerate(circ)))
    ut=set();uc=set();m={}
    for dist,i,j in pairs:
        if i in ut or j in uc or dist>85: continue
        ut.add(i);uc.add(j);m[j]=(tags[i][0],dist)
    for j,c in enumerate(circ):
        tag,dist=m.get(j,(None,None))
        blk=BLK[c[0]]
        if c[0]=='Y' and ntri[id(c)]>=2: blk='Verkada CY53-E'
        if tag=='C-1-36' and pn=='0': blk='Verkada CB63-E'
        x=bx+c[1]*pi; y=by+c[2]*pi
        row=dict(block=blk,sheet=sh,at=f"{x:.3f},{y:.3f}",closet=cl,cable="A1X")
        if tag: row['oldTag']=tag
        rows.append(row); report.append((sh,tag,blk,round(dist or -1)))
    for i,t in enumerate(tags):
        if i not in ut: report.append((sh,t[0],'UNPAIRED TAG',0))
json.dump(rows,open(sys.argv[2],'w'),indent=0)
c=collections.Counter((r[0],r[2]) for r in report)
for k,n in sorted(c.items()): print(k,n)
for r in report:
    if r[1] is None or r[2]=='UNPAIRED TAG' or r[3]>35 or 'CY53' in r[2] or 'CB63' in r[2] or 'CH53' in r[2]: print(r)
