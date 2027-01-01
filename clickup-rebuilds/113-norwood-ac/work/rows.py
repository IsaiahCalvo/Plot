import json, math
S=json.load(open('spots.json'))['spots']; BX,BY,BW,BH=0,3.861,32.272,15.187
at=lambda u,v,du=0,dv=0:f"{round(BX+u*BW+du,2)},{round(BY+v*BH+dv,2)}"
L1,L2,L3=(0.4539,0.7547),(0.1842,0.7173),(0.7003,0.4513)
CL={1:'IDF ACS 1, Mail Room',2:'IDF ACS 2, Server Room',3:'IDF ACS 3, Near Room 44'}
rows=[]
# panels
for i,(loc,model,dx) in enumerate([(1,'AC42',0),(1,'AC42',0.45),(1,'AC12',0.9),(2,'AC42',0),(2,'AC42',0.45),(3,'AC42',0),(3,'AC12',0.45)]):
    u,v={1:L1,2:L2,3:L3}[loc]
    rows.append(dict(block='ACP',sheet='B01',at=at(u,v,dx,-0.5),closet=CL[loc],location=CL[loc].split(', ')[1],model=model))
# existing doors to nearest location (cap: loc1 4, loc2 7, loc3 the rest)
ext=sorted([k for k in S if k.startswith('EXT-')],key=lambda k:int(k[4:]))
d=lambda k,L:math.dist((S[k][0]*BW,S[k][1]*BH),(L[0]*BW,L[1]*BH))
for k in ext:
    n=int(k[4:]); loc=1 if n in (1,2,3,12) else 3 if n in (9,10,11,14) else 2
    rows.append(dict(block='CR',typical='A1',sheet='B01',at=at(*S[k]),closet=CL[loc],location='Existing Door '+k,oldTag=k,door='Existing access control door '+k))
DOOR={'N-1':('A2','Door GTa, ADA operator',1),'N-2':('A3','Door 051a, MPR pair',1),
      'N-3':('C2','Door 017a, Gym pair',None),'N-4':('C2','Door 017b, Gym pair',None),'N-12':('C3','Door 101a, Cafeteria pair',None)}
for k in ['N-%d'%i for i in range(1,14)]:
    typ,loc,cl=DOOR.get(k,('C1','Restroom door',None))
    r=dict(block='CR',typical=typ,sheet='B01',at=at(*S[k]),location=loc,oldTag=k,door=loc)
    if cl: r['closet']=CL[cl]
    else: r['closet']=CL[3] if typ in('C2','C3') else CL[1]
    rows.append(r)
for k in ['GWE-1','GWE-2','GWE-3','GWE-4']: rows.append(dict(block='GWE',typical='M1',sheet='B01',at=at(*S[k],0,0.25),closet=CL[1],location='Corridor ceiling, '+k,oldTag=k))
for k in ['PIM-1','PIM-2']: rows.append(dict(block='PIM',typical='M2',sheet='B01',at=at(*S[k],0,0.25),closet=CL[3],location='Corridor ceiling, '+k,oldTag=k))
json.dump(rows,open('rows.json','w'),indent=1)
from collections import Counter; print(len(rows),Counter((r['block'],r.get('typical'),r['closet'][9:10]) for r in rows))
