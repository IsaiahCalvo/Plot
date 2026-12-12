import json, numpy as np
M=np.array(json.load(open('bogen-to-arch.json'))); raw=json.load(open('paging-raw.json'))
BX,BY,PI=1.212,0.585,0.027777
T={'0000ff':('SPK','CSD2X2VRU','V11'),'7f00ff':('SPK','SEC4T','V11'),'37dd00':('SPK','MB8TSLVR','V2'),
   'ff0000':('SPK','AT10A','V9'),'ff7f00':('SPK','SPT15A','V3'),'ff00ff':('SPK','BDT30A','V3'),'00ffff':('SPK','SPT5A','V3')}
rows=[]
from collections import Counter
for f,cl in raw.items():
  if f not in T: continue
  for c in cl:
    lim=0.8 if f=='37dd00' else 1.5
    if (c[2]-c[0])<lim or (c[3]-c[1])<lim: continue
    x,y=np.array([(c[0]+c[2])/2,(c[1]+c[3])/2,1])@M
    if not (10<x<1060 and 50<y<715) or (x>930 and y>700): continue
    blk,model,typ=T[f]
    gym = 690<x<930 and 230<y<420
    field= x>760 and y>440
    if model in ('SPT15A','BDT30A','SPT5A'):
      zone='New Gym' if gym else ('Field House' if field else 'Exterior')
    elif model=='SEC4T': zone='Theater'
    elif x<330: zone='Offices'
    else: zone='Building'
    rows.append({'block':blk,'sheet':'B01','at':[round(BX+x*PI,3),round(BY+y*PI,3)],'model':model,'typical':typ,'zone':zone})
rows.sort(key=lambda r:(r['at'][1]//3,r['at'][0]))
print(len(rows),Counter((r['model'],r['zone']) for r in rows))
json.dump(rows,open('paging-devices.json','w'))
