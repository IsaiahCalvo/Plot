import json
d=json.load(open('devs.json'))
d.append({'tag':'EXT-1','kind':'EXT','x':474,'y':456.6,'deg':127})
d.append({'tag':'Intercom-1','kind':'IC','x':1640,'y':1170,'deg':0})
B={'INT':'i-PRO WV-S22500-F3L','MS':'i-PRO WV-S8544L','FE':'i-PRO WV-S4176A','EXT':'i-PRO WV-S25500-V3LN','AC':'CR','DPI':'DC','IC':'IC'}
T={'MS':'R11','FE':'P3','EXT':'N9','INT':'N17'}
rows=[]
for x in d:
    low = x['y']<900 and x['x']<1450
    if low: at=(0.318+x['x']*0.020202, 1.545+x['y']*0.020202); sh='B01'
    else: at=(-18.652+x['x']*0.020202, -11.172+x['y']*0.020202); sh='B02'
    r={'block':B[x['kind']],'sheet':sh,'at':'%.3f,%.3f'%at,'oldTag':x['tag']}
    if x['kind'] in T: r['typical']=T[x['kind']]
    if x['kind']=='MS': r['model']='WV-S8544L'
    if x['kind']=='FE': r['model']='WV-S4576L'
    if x['kind']=='EXT': r['model']='WV-S25500-F3L'
    if x['kind']=='IC': r['model']='IX-DV'
    rows.append(r); x['sheet']=sh
json.dump(rows,open('rows71.json','w'),indent=0)
json.dump(d,open('devs2.json','w'))
from collections import Counter;print(Counter((r['sheet'],r['block']) for r in rows))
