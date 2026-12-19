import json,math
W=json.load(open('words.json'))
BX,BY,PI=1.552,0.814,0.010173; K=3029/727
def sheet(x,y): return [round(BX+(x-234)*K*PI,3), round(BY+(y-113)*K*PI,3)]
rooms={'WL-1-01':'Main Office 001','WL-1-02':'Main Office 001','WL-1-03':'Main Office 001','WL-1-04':'Nurse Office 003','WL-1-05':'Music 007','WL-1-06':'Restroom','WL-1-07':'Kindergarten 010','WL-1-08':'Art 011','WL-1-09':'Restroom 012','WL-1-10':'World Language 013','WL-1-11':'Science 015',
'WL-2-01':'4th Grade 101','WL-2-02':'3rd Grade 102','WL-2-03':'5th Grade 103','WL-2-04':"Girls' Restroom",'WL-2-05':"Boys' Restroom",'WL-2-06':'2nd Grade 107','WL-2-07':'1st Grade 108','WL-2-08':'Leveled Library 109','WL-2-09':'Media Center 110',
'WL-3-01':'Social Studies 201','WL-3-02':'Math 202','WL-3-03':'ELA 7th Grade 203','WL-3-04':"Girls' Restroom",'WL-3-05':"Boys' Restroom",'WL-3-06':'Cafeteria 208'}
rows=[]
for pg in ['1','2','3']:
    ws=W[pg]; circ=[w for w in ws if w[0]=='WL']; tags=sorted([w for w in ws if w[0].startswith('WL-')])
    pairs=sorted(((math.hypot(t[1]-c[1],t[2]-c[2]),i,j) for i,t in enumerate(tags) for j,c in enumerate(circ)))
    ut,uc,m=set(),set(),{}
    for d,i,j in pairs:
        if i in ut or j in uc: continue
        ut.add(i); uc.add(j); m[i]=(circ[j],d)
    for i,t in enumerate(tags):
        c,d=m[i]
        typ='C4' if t[0]=='WL-1-06' else 'C5' if t[0] in ('WL-2-09','WL-3-06') else 'C3'
        rows.append(dict(block='WL',sheet='B0'+pg,at=sheet(c[1],c[2]),location=rooms[t[0]],typical=typ,_tag=t[0],_d=round(d,1)))
    gws={}
    for w in ws:
        if w[0].startswith('GW-'):
            if w[0]=='GW-1-02' and w[1]<600: continue
            gws[w[0]]=w
    for g in sorted(gws):
        w=gws[g]
        rows.append(dict(block='GW',sheet='B0'+pg,at=sheet(w[1],w[2]-16),location='Ceiling',typical='M4' if g in ('GW-2-03','GW-3-02') else 'M5',_tag=g))
for r in rows: print(r)
json.dump([{k:v for k,v in r.items() if not k.startswith('_')} for r in rows],open('devices.json','w'),indent=0)
