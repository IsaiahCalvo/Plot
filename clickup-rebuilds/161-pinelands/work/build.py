import json,math,re,pymupdf as f
W='/mnt/project-files/clickup-rebuilds/161-pinelands/work/'
k=0.016163
at=lambda x,y:f"{-0.14+x*k:.3f},{-2.176+y*k:.3f}"
d=f.open('/mnt/project-files/clickup-rebuilds/161-pinelands/orig/edc-design.pdf')
CL={0:[('Closet 1',819,918),('Closet 2',817,423)],
    1:[('Closet 1',864,972),('Closet 2',1242,1431),('Closet 3',1602,909),('Closet 4',1197,522)]}
IC={0:[(819,1154),(846,1134)],1:[(858,1180),(846,1123),(106,1059)]}
IPAD={0:(751,1105),1:(965,1108)}
rows=[];closets=[]
for pg,sheet,bld in [(0,'B01','Junior High School'),(1,'B02','High School')]:
    p=d[pg]
    cls=[(f'{n}, {bld}',x,y) for n,x,y in CL[pg]]
    near=lambda x,y:min(cls,key=lambda c:math.hypot(c[1]-x,c[2]-y))[0]
    for w in p.get_text('words'):
        if re.fullmatch(r'AC-\d+',w[4]):
            x,y=(w[0]+w[2])/2,(w[1]+w[3])/2
            if x>2100: continue   # legend and the not-on-map list
            n=int(w[4][3:])
            loc=f'{w[4]} (existing door, reader swap)'
            if pg==1 and n in (23,24,25): loc=f'{w[4]} (new internal door, new composite cable)'
            cl='Closet 4, High School' if (pg==1 and n in (23,24,25)) else near(x,y)
            rows.append(dict(block='CR',sheet=sheet,at=at(x,y),closet=cl,location=loc,oldTag=w[4],hardware='Existing, reused (owner)' if 'existing' in loc else ''))
    for j,(x,y) in enumerate(IC[pg],1):
        rows.append(dict(block='IC',sheet=sheet,at=at(x,y),closet=near(x,y),typical='library:A11',location=f'Intercom-{j} (used as reader)',hardware='Existing, reused (owner)'))
    x,y=IPAD[pg]; rows.append(dict(block='DS',sheet=sheet,at=at(x,y),closet=near(x,y),location='Main office iPad desk station'))
    closets+= [(n,sheet,at(x,y)) for n,x,y in cls]
for r in rows:
    if not r.get('hardware'): r.pop('hardware',None)
json.dump(rows,open(W+'rows.json','w'),indent=1); json.dump(closets,open(W+'closets.json','w'))
from collections import Counter
print(len(rows),Counter((r['sheet'],r['block']) for r in rows)); print(closets)
