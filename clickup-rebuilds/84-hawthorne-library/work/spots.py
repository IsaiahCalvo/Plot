import pymupdf as fitz, math, json, re
p=fitz.open('../originals/design.pdf')[1]
C={(1.0,1.0,0.0):'Y',(1.0,0.0,0.0):'R',(0.49,0.39,0.62):'P',(0.92,0.44,0.05):'O'}
bodies={};cones={}
for dr in p.get_drawings():
    r=dr['rect'];f=dr.get('fill')
    if not f or r.x0>2180 or r.y0<140 or r.x0<60: continue
    c=C.get(tuple(round(x,2) for x in f))
    if not c: continue
    kind=''.join(i[0] for i in dr['items'])
    key=(round(r.x0),round(r.y0),round(r.x1),round(r.y1))
    if kind=='cccc' and r.width<16: bodies[key]=(c,(r.x0+r.x1)/2,(r.y0+r.y1)/2)
    elif kind=='lll':
        pts=[q for it in dr['items'] for q in it[1:]]
        cones[key]=(c,pts)
tags=[]
seen=set()
for w in p.get_text('words'):
    if re.match(r'^(INT|EXT|MS)',w[4]) and w[4] not in seen:
        seen.add(w[4]); tags.append((w[4],(w[0]+w[2])/2,(w[1]+w[3])/2))
pairs=sorted((math.hypot(bx-tx,by-ty),t,b) for t,tx,ty in tags for b,(c,bx,by) in bodies.items())
used=set();got={}
for dd,t,b in pairs:
    if t in got or b in used: continue
    got[t]=b;used.add(b)
rows=[]
for t,tx,ty in tags:
    b=got[t];c,bx,by=bodies[b]
    heads=[]
    for k,(cc,pts) in cones.items():
        # cone apex touches the body
        if min(math.hypot(q.x-bx,q.y-by) for q in pts)<9:
            cx=sum(q.x for q in pts)/len(pts); cy=sum(q.y for q in pts)/len(pts)
            heads.append(round(math.degrees(math.atan2(cx-bx,-(cy-by)))%360))
    heads=sorted(set(heads))
    up = bx>1950
    pt=[round((bx-1962)*2,1),round((by-1002)*2,1)] if up else [round(bx-72,1),round(by-144,1)]
    rows.append(dict(tag=t,col=c,page='upper' if up else 'main',pt=pt,heads=heads,d=round(dd,1) if False else round(math.hypot(bx-tx,by-ty),1)))
for r in rows: print(r)
json.dump(rows,open('spots.json','w'),indent=1)
print(len(rows),len(bodies))
