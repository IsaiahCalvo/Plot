import json
D=json.load(open('/mnt/project-files/clickup-rebuilds/13-englewood-parks/work/devices.json'))
BOX={'rink':('B01',0.209,1.123,.026612),'mackay-park':('B02',4.191,3.239,.017238),'mackay-office':('B03',2.006,.193,.032685),
     'glenbrook':('B04',4.269,1.315,.0218),'garrett':('B05',1.234,1.849,.023997),'denning':('B06',5.01,.607,.019616)}
BLOCK={'CD43':'CD43','CD43-E':'CD43','CD63-E':'CD63','CY63-E':'CY63-E','CH63-E':'CH63-E','CF83-E':'CF83-E','CB62-TE':'CB63-E','CM42':'CM42','NS-5AC':'PTP'}
rows=[]
def add(site,tag,model,at,typ,loc,desc=None):
  sh,bx,by,pi=BOX[site]
  r={'block':BLOCK[model],'sheet':sh,'at':[round(bx+at[0]*pi,3),round(by+at[1]*pi,3)],'typical':typ,'location':loc,'model':('Ubiquiti NS-5AC' if model=='NS-5AC' else model),'oldTag':tag}
  if desc: r['description']=desc
  rows.append(r)
# Rink exterior from the deck
rk={d['tag']:d for d in D['rink']['devices']}
RT={'MS-EXT-1':'R7','MS-EXT-2':'R7','MS-EXT-3':'R8','MS-EXT-4':'R7','MS-EXT-5':'R7','MS-EXT-6':'R8','EXT-1':'N2','EXT-2':'N2','EXT-3':'N2','EXT-4':'N2','EXT-5':'N2','EXT-6':'N3'}
RL={'MS-EXT-1':'Exterior, East Entry','MS-EXT-2':'Exterior, South Wall','MS-EXT-3':'Exterior, West Wall','MS-EXT-4':'Exterior, North Wall (Patio)','MS-EXT-5':'Exterior, Pool Deck','MS-EXT-6':'Exterior, Pool Deck','EXT-1':'Exterior, East Entry','EXT-2':'Exterior, East Entry','EXT-3':'Exterior, East Entry','EXT-4':'Exterior, East Walk','EXT-5':'Exterior, Southeast Corner','EXT-6':'Exterior, West Wall'}
for t in ['MS-EXT-1','MS-EXT-2','MS-EXT-3','MS-EXT-4','MS-EXT-5','MS-EXT-6','EXT-1','EXT-2','EXT-3','EXT-4','EXT-5','EXT-6']:
  add('rink',t,rk[t]['model'],rk[t]['at'],RT[t],RL[t])
# Rink interior (photo key only; spots inside the building are approximate)
for t,m,at,typ,loc in [('INT-1','CD43',(612,388),'N1','Front Lobby'),('INT-2','CD43',(612,420),'N1','Front Lobby'),('INT-3','CD43',(640,450),'N1','Front Lobby'),('INT-4','CD43',(585,470),'N1','Conference Room'),
  ('INT-5','CD43-E',(250,340),'N2','Maintenance Room'),('INT-6','CD43-E',(250,380),'N2','Maintenance Room'),('INT-7','CD43-E',(250,420),'N2','Maintenance Room'),('INT-8','CD43',(290,470),'N1','Storage Closet'),
  ('INT-9','CD63-E',(340,330),'N16','Rink'),('MS-INT-10','CY63-E',(440,330),'R6','Rink'),('INT-11','CD63-E',(520,420),'N16','Rink'),('INT-12','CD63-E',(380,470),'N16','Rink')]:
  add('rink',t,m,at,typ,loc)
# Mackay Park
mp={d['tag']:d for d in D['mackay-park']['devices']}
fix={'EXT-2':(757,320),'EXT-4':(762,200),'EXT-5':(742,166),'AP-1':(686,268)}
for t,typ,loc in [('EXT-1','N16','Snack Shop, West Wall'),('EXT-2','P1','Snack Shop, South Eave'),('EXT-3','N16','Snack Shop, East Wall'),('EXT-4','N16','Snack Shop, East Wall'),('EXT-5','Q4','Snack Shop, North Wall'),
                  ('MS-EXT-6','N12','Score Board Pole'),('MS-EXT-7','N12','Pole Near Tennis Courts'),('AP-1','M8','Snack Shop Roof Pole'),('AP-2','M8','Score Board Pole')]:
  add('mackay-park',t,mp[t]['model'],fix.get(t,mp[t]['at']),typ,loc)
# Mackay Park Offices: the deck shows only the NVR screen, so spots go round the building (approximate)
ext=[(330,250),(400,240),(470,240),(540,260),(545,340),(540,420),(470,440),(400,440),(330,420)]
for i,at in enumerate(ext,1): add('mackay-office',f'EXT-{i}','CD43-E',at,'N2','Office Exterior')
for i,at in enumerate([(380,300),(430,300),(480,300),(400,370),(470,370)],1): add('mackay-office',f'INT-{i}','CM42',at,'N7','Office Interior')
# Glenbrook
for t,m,at,typ,old in [('EXT-1','CD43-E',(675,170),'N2','EXT-1'),('EXT-2','CD43-E',(578,92),'N2','EXT-2'),('EXT-3','CD43-E',(352,132),'N2','EXT-3'),('EXT-4','CD43-E',(362,190),'N2','EXT-4'),
                       ('EXT-5','CD63-E',(464,216),'N3','EXT-1 (second)'),('EXT-6','CD63-E',(570,185),'N3','EXT-1 (third)')]:
  add('glenbrook',old,m,at,typ,'Field House Exterior')
for i,at in enumerate([(420,160),(470,150),(520,170),(450,200)],1): add('glenbrook',f'INT-{i}','CM42',at,'N7','Field House Interior')
# Garrett
g={d['tag']:d for d in D['garrett']['devices']}
add('garrett','MS-EXT-1','CH63-E',g['MS-EXT-1']['at'],'N17','Pole Near Tennis Courts')
add('garrett','MS-EXT-2','CY63-E',g['MS-EXT-2']['at'],'R6','Field House')
dn={d['tag']:d for d in D['denning']['devices']}
add('denning','MS-EXT-1','CH63-E',dn['MS-EXT-1']['at'],'N17','Pole Near Walkway')
add('denning','MS-EXT-2','CH63-E',dn['MS-EXT-2']['at'],'N17','Pole Near Kids Playground')
json.dump(rows,open('/mnt/project-files/clickup-rebuilds/13-englewood-parks/work/plot-devices.json','w'),indent=1)
from collections import Counter
print(len(rows), Counter(r['model'] for r in rows))
