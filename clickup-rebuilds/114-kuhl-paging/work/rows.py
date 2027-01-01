import json
S=json.load(open('spots.json')); BX,BY,BW,BH=0,1.643,32.272,19.622
at=lambda u,v,du=0,dv=0:f"{round(BX+u*BW+du,2)},{round(BY+v*BH+dv,2)}"
TYP={'BDT30A':'V5','MB8TSLVR':'V6','SPT30A':'V7'}
B8A={'SPK-018','SPK-022','SPK-021','SPK-017','SPK-032','SPK-041'}
def where(t,u):
    if u<0.45: return ('Building 8','Building 8 West' if t in B8A else 'Building 8 East')
    if u<0.62: return ('Plastics Building','Plastics Building')
    if u<0.77: return ('Main Building','Main Building')
    return ('Building 5','Building 5')
rows=[]
HEAD={'Main Building':(0.726,0.19),'Building 8':(0.146,0.228),'Plastics Building':(0.565,0.36),'Building 5':(0.81,0.64)}
for b,(u,v) in HEAD.items():
    base=dict(sheet='B01',closet=b,location=b+' paging backboard')
    if b=='Main Building': rows.append(dict(base,block='PA',typical='V1',at=at(u,v,0,0.6),zone='Main Building @ 70 V'))
    elif b=='Building 8':
        rows.append(dict(base,block='AMP',typical='V2',at=at(u,v,0,0.6),zone='Building 8 West @ 70 V'))
        rows.append(dict(base,block='AMP',typical='V3',at=at(u,v,0.5,0.6),zone='Building 8 East @ 70 V'))
    else: rows.append(dict(base,block='AMP',typical='V4',at=at(u,v,0,0.6),zone=f'{b} @ 70 V'))
for s in S['spk']:
    b,z=where(s['tag'],s['u'])
    blk='HRN' if s['model'] in ('BDT30A','SPT30A') else 'SPK'
    rows.append(dict(block=blk,typical=TYP[s['model']],sheet='B01',at=at(s['u'],s['v']),zone=z,closet=b,oldTag=s['tag'],location=b))
json.dump(rows,open('rows.json','w'),indent=1)
from collections import Counter; print(len(rows),Counter(r['zone'] for r in rows if r['block'] in('HRN','SPK')))
