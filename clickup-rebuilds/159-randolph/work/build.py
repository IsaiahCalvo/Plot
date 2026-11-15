import json,math
W='/mnt/project-files/clickup-rebuilds/159-randolph/work/'
k=0.025975
at=lambda x,y:f"{-2.158+x*k:.3f},{-4.181+y*k:.3f}"
BLK={'MCAM WV-S8574L':('i-PRO WV-S8544L','WV-S8574L','library:R20'),
     'PTZ WV-X66700-Z3S':('i-PRO WV-S66700-Z3','WV-X66700-Z3S',None),
     'FCAM WV-S2536LNA':('i-PRO WV-S25500-V3LN','WV-S2536LNA',None),
     'FCAM WV-X15302-Z1L':('i-PRO WV-X15302-Z1L',None,None),
     'FCAM WV-S4576LA':('i-PRO WV-S4576L','WV-S4576LA',None),
     'FCAM WV-S4556LA':('i-PRO WV-S4556L','WV-S4556LA',None),
     'FCAM WV-S2236LA':('i-PRO WV-S22500-V3L','WV-S2236LA',None)}
def key(k): return ' '.join(k.split()[:2])
rows=[]
def add(sheet,kind,x,y,closets,loc=''):
    blk,model,typ=BLK[kind]
    cl=min(closets,key=lambda c:math.hypot(c[1]-x,c[2]-y))[0]
    r=dict(block=blk,sheet=sheet,at=at(x,y),closet=cl,location=loc or kind.split()[0])
    if model: r['model']=model
    if typ: r['typical']=typ
    rows.append(r)
for school,sheet,fn,closets in [('Shongum','B01','sh.json',[('Node 1',765.6,398.8),('Node 2',500.5,704)]),('Fernbrook','B02','fb.json',[('MDF',767.5,537)])]:
    R=json.load(open(W+fn))
    res={key(k):v['hits'] for k,v in R.items()}
    orange=res['MCAM WV-S8574L']
    seen=[]
    for kind,hits in res.items():
        if kind in ('ID 2','ID'): continue
        for h in hits:
            x,y=h[:2]
            if any(math.hypot(x-a,y-b)<6 for a,b in seen): continue
            seen.append((x,y))
            if kind in ('MCAM WV-S8574L','FCAM WV-S2536LNA'):
                continue
            lower = school=='Fernbrook' and x<677 and y>720
            add(sheet,kind,x,y,closets,('Lower floor, ' if lower else '')+kind.split()[0])
    # orange: classify by yellow cone result saved
    ylw=json.load(open(W+fn.replace('.json','-ylw.json')))
    for (x,y),yel in ylw:
        kind='MCAM WV-S8574L' if yel>0.15 else 'FCAM WV-S2536LNA'
        lower = school=='Fernbrook' and x<677 and y>720
        add(sheet,kind,x,y,closets,('Lower floor, ' if lower else '')+kind.split()[0])
# Fernbrook second X15302 (hidden under the corner MCAM, by the bottom LPR note)
add('B02','FCAM WV-X15302-Z1L',1227,785,[('MDF',767.5,537)],'LPR (second, by the lower right entrance)')
json.dump(rows,open(W+'rows.json','w'),indent=1)
from collections import Counter
print(len(rows),Counter((r['sheet'],r.get('model') or r['block']) for r in rows))
