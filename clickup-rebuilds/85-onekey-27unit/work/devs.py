import json, math, pymupdf as fitz
M=json.load(open('marks.json'))
for m in M: m['stroke']=tuple(m['stroke'])
def V(page,x,y):
    if page==0: return '%.3f,%.3f'%(0.312+x*0.026242, 0+y*0.026242)
    return '%.3f,%.3f'%(3.045+x*0.010101, 2.727+y*0.010101)
SH=['B01','B02','B03','B04','B05','B06']
rows=[];views=[]
def legend(m):
    r=m['raw']
    if m['page']==0: return 505<r[0]<545 and r[1]>735
    return r[0]<460
cams=[m for m in M if m['type']=='Line' and m['stroke'][:2]==(1.0,0.5) and not legend(m)]
# pair arrows sharing a tail -> one multisensor
used=set()
for i,a in enumerate(cams):
    if i in used: continue
    heads=[a]
    for j,b in enumerate(cams):
        if j>i and j not in used and b['page']==a['page'] and math.dist(a['tail'],b['tail'])<14:
            heads.append(b); used.add(j)
    used.add(i)
    pg=a['page']; x,y=a['tail']
    hd=[round(math.degrees(math.atan2(h['head'][0]-h['tail'][0],-(h['head'][1]-h['tail'][1])))%360) for h in heads]
    if len(heads)==2: b,t,model='Multi-Sensor','R11','WV-U85402-V2L'
    elif pg==0 or (pg==1 and y<720 and x>600 and x<1200 and False): b,t,model='Exterior Dome','N9','WV-U2540LA'
    else: b,t,model='C','N17','WV-U31401-F2L'
    rows.append(dict(block=b,typical=t,sheet=SH[pg],at=V(pg,x,y),model=model)); views.append(hd)
for m in M:
    if legend(m) or not m['stroke'] or m['type']=='Square' and m['raw'][2]-m['raw'][0]>200: continue
    pg=m['page']; st=m['stroke']
    if m['type']=='Line' and st==(0.0,0.0,1.0):
        x,y=m['tail']; rows.append(dict(block='PTZ',typical='S1',sheet=SH[pg],at=V(pg,x,y),model='WV-U65301-Z1'))
        views.append([round(math.degrees(math.atan2(m['head'][0]-x,-(m['head'][1]-y))))%360])
    elif m['type']=='Line': continue
    elif m['type']=='FreeText': continue
    else:
        x,y=m['at']
        if st==(1.0,0.0,0.5): rows.append(dict(block='CR',typical='A1',sheet=SH[pg],at=V(pg,x,y)))
        elif st==(0.0,1.0,0.0): rows.append(dict(block='IC',typical='A2',sheet=SH[pg],at=V(pg,x,y),model='IXG-DM7-HIDA'))
        elif st==(1.0,0.0,0.0): rows.append(dict(block='WAP',typical='W1',sheet=SH[pg],at=V(pg,x,y)))
        elif st==(0.0,1.0,1.0): rows.append(dict(block='LPR',typical='Q1',sheet=SH[pg],at=V(pg,x,y),model='WV-S1536LA'))
        else: print('??',m); continue
        views.append(None)
# apartment stations at each unit label
d=fitz.open('clean.pdf')
for pg in range(2,6):
    p=d[pg];R=p.rotation_matrix
    for w in p.get_text('words'):
        if w[4]=='APT.':
            r=fitz.Rect(w[:4])*R; rows.append(dict(block='Apartment Station',typical='K1',sheet=SH[pg],at=V(pg,r.x0+20,r.y1+25),model='IX-RS-W',location='Apartment, at unit entry (field verify)')); views.append(None)
rows.append(dict(block='IC',typical='K2',sheet='B02',at=V(1,690,720),model='IX-SSA',location='Package room')); views.append(None)
for r in rows: r['closet']='IDF'
json.dump(rows,open('devs.json','w'),indent=0); json.dump(views,open('views.json','w'))
import collections; print(collections.Counter((r['block'],r['sheet']) for r in rows)); print(len(rows))
for r,v in zip(rows,views):
    if r['block'] in ('C','Exterior Dome','Multi-Sensor') and r['sheet']=='B02': print(r['at'],v)
