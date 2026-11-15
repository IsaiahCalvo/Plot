import json
d=json.load(open('devshs.json'))
d+= [{'tag':'EXT-1','kind':'EXT','x':613,'y':992,'deg':54},{'tag':'EXT-2','kind':'EXT','x':606,'y':1248,'deg':313},
     {'tag':'Intercom Reader 1','kind':'IC','x':1515,'y':628},{'tag':'Intercom Reader 2','kind':'IC','x':594,'y':1158}]
B={'INT':'i-PRO WV-S22500-F3L','MS':'i-PRO WV-S8544L','FE':'i-PRO WV-S4176A','EXT':'i-PRO WV-S25500-V3LN','AC':'CR','DPI':'DC','IC':'IC'}
T={'MS':'R11','FE':'P3','EXT':'N9','INT':'N17','AC':'A1','DPI':'E1'}
M={'MS':'WV-S8544L','FE':'WV-S4576L','EXT':'WV-S25500-F3L','IC':'IX-DV'}
rows=[]
for x in d:
  r={'block':B[x['kind']],'sheet':'B01','at':'%.3f,%.3f'%(2.147+x['x']*0.013783,0.222+x['y']*0.013783),'oldTag':x['tag']}
  if x['kind'] in T: r['typical']=T[x['kind']]
  if x['kind'] in M: r['model']=M[x['kind']]
  rows.append(r)
json.dump(rows,open('rowshs.json','w'),indent=0); json.dump(d,open('devshs2.json','w'))
print(len(rows))
