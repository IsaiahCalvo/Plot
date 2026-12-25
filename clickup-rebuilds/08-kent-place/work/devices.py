import json, re
m=json.load(open('matched.json'))
BX,BY,PI=1.212,0.585,0.027777
IC_DOOR={1:1,2:2,3:3,4:4,5:8,6:9,7:10,8:16}
DOOR_IC={v:k for k,v in IC_DOOR.items()}
rows=[]; views=[]
def num(t): return int(re.findall(r'\d+',t)[-1])
seen=set()
order={'INT':0,'EXT':1,'FE':2,'MS':3,'AC':4,'IC':5}
for pn in ['1','2','3']:
  pg=m[pn]; img=pg['img']; k=1224/(img[2]-img[0])
  devs=sorted(pg['devices'],key=lambda r:(order[r['kind']],num(r['tag'])))
  icpos={num(r['tag']):r for r in devs if r['kind']=='IC'}
  for r in devs:
    ax=(r['sym'][0]-img[0])*k; ay=(r['sym'][1]-img[1])*k
    at=[round(BX+ax*PI,3),round(BY+ay*PI,3)]
    tag=r['tag']; old=tag
    if old in seen: old=old+' (2nd)'
    seen.add(tag)
    row={'sheet':'B0'+pn,'at':at,'oldTag':old}
    kd=r['kind']
    if kd=='INT': row.update(block='Verkada CM42',model='CM42')
    elif kd=='EXT': row.update(block='Verkada CD53',model='CD52-E')
    elif kd=='FE': row.update(block='Verkada CF83-E',model='CF81-E')
    elif kd=='MS': row.update(block='Verkada CH53-E',model='CH52-E',typical='R9')
    elif kd=='AC':
      n=num(tag)
      if n in DOOR_IC: continue  # the intercom is this door's reader
      row.update(block='CR',model='AD34')
    elif kd=='IC':
      n=num(tag); row.update(block='IC',model='TD52',oldTag=f'{tag} (AC-D-{IC_DOOR[n]})')
    rows.append(row)
    if r.get('heading') is not None and kd in ('INT','EXT','MS'): views.append({'oldTag':row['oldTag'],'heading':r['heading']})
json.dump(rows,open('devices.json','w'),indent=0); json.dump(views,open('views.json','w'))
from collections import Counter
print(len(rows),Counter((r['sheet'],r['block']) for r in rows))
