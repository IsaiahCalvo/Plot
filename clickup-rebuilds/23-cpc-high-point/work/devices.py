import json, numpy as np
W='/mnt/project-files/clickup-rebuilds/23-cpc-high-point/'
S=json.load(open(W+'work/symbols.json')); R=json.load(open(W+'work/reg.json'))
PL={1:dict(sheet='B02',x=7.505,y=-0.879,pi=0.010101,rot=1728),0:dict(sheet='B03',x=-1.205,y=-0.182,pi=0.015152),
    2:dict(sheet='B04',x=1.375,y=2.79,pi=0.011364),4:dict(sheet='B05',x=-13,y=-4.216,pi=0.022727)}
def sheet(page,x,y,dx=0,dy=0):
    p=PL[page]
    if 'rot' in p: x,y=p['rot']-y,x
    return p['sheet'],[round(float(p['x']+x*p['pi']+dx),3),round(float(p['y']+y*p['pi']+dy),3)]
def design_to_arch(b,x,y):
    v=R[b]; M=np.array(v['M']); a=M@np.array([(x-v['clip'][0])*v['zd'],(y-v['clip'][1])*v['zd'],1.0]); return a[0]/v['za'],a[1]/v['za']
LOC={'hs1':'Health Services','res1':'Girls Residence','annex':'Annex','admin':'Admin Building'}
rows=[]
def add(block,page,x,y,old,loc,**kw):
    sh,at=sheet(page,x,y,kw.pop('dx',0),kw.pop('dy',0)); r={'block':block,'sheet':sh,'at':at,'location':loc,'oldTag':old}; r.update(kw); rows.append(r)
# head end and closet gear (arch page points)
add('LENS IP',1,1000,700,'LENS IP Base','MDF, Admin Building',typical='X7')
add('EXP',1,1000,700,'LENS Exp-3','MDF, Admin Building',dx=0.6)
add('IPS',1,1000,700,'Algo 8180-3','MDF, Admin Building',dx=1.2)
add('PA',1,1076,711,'PA Tie-In','MDF, Admin Building',typical='X12')
add('LDS',1,1000,700,'Lockdown Stopper','MDF, Admin Building',dy=0.6)
add('EXP',2,1707,621,'LENS Exp-1','IDF, Health Services')
add('IPS',2,1707,621,'Algo 8180-1','IDF, Health Services',dx=0.6)
add('EXP',4,878,447,'LENS Exp-2','IDF, Girls Residence')
add('IPS',4,878,447,'Algo 8180-2','IDF, Girls Residence',dx=0.6)
for s in S:
    k=s['kind']
    if k=='redfill': continue
    b=s['bldg']; x,y=s['design']
    if s['label']=='ST-E-7' and k=='outdoor' and s['size'][0]==38 and s['design'][0]<1600: continue  # the LENS IP star, not a strobe
    if s['label']=='ST-E-7': b='admin'
    ax,ay=design_to_arch(b,x,y); page=R[b]['page']
    blk={'outdoor':'ST-E','indoor':'ST-I','button':'LDB'}[k]
    add(blk,page,ax,ay,s['label'],LOC[b]+(' exterior wall' if k=='outdoor' else ''))
order={'LENS IP':0,'EXP':1,'IPS':2,'PA':3,'LDS':4,'LDB':5,'ST-I':6,'ST-E':7}
rows.sort(key=lambda r:(order[r['block']],r['sheet'],r['oldTag']))
from collections import Counter; print(Counter(r['block'] for r in rows))
for r in rows: print(r)
json.dump(rows,open(W+'work/devices.json','w'),indent=0)
