import json, math, numpy as np
from scipy.optimize import linear_sum_assignment
d=json.load(open('pairld.json'))
T={t:(x,y) for t,x,y in d['texts']}
def match(points,tags):
  C=np.array([[math.hypot(px-T[t][0],py-T[t][1]) for t in tags] for (px,py,*_) in points])
  r,c=linear_sum_assignment(C); return {tags[j]:(points[i],C[i,j]) for i,j in zip(r,c)}
out=[]; heads=[]
for cx,cy in d['cams']:
  tx,ty=min(d['tris'],key=lambda t:math.hypot(t[0]-cx,t[1]-cy))
  heads.append((cx,cy,round(math.degrees(math.atan2(tx-cx,-(ty-cy)))%360)))
for t,(p,dist) in match(heads,[f'INT-{i}' for i in range(1,22)]).items(): out.append(dict(tag=t,kind='INT',x=p[0],y=p[1],deg=p[2],dist=round(dist)))
cl=[]
for x,y,w in d['ms']:
  if not any(math.hypot(c[0]-x,c[1]-y)<30 for c in cl): cl.append((x,y))
cents=[]
for c in cl:
  pts=[(x,y) for x,y,w in d['ms'] if math.hypot(c[0]-x,c[1]-y)<30]; cents.append((sum(p[0] for p in pts)/len(pts),sum(p[1] for p in pts)/len(pts)))
for t,(p,dist) in match(cents,[f'MS-EXT-{i}' for i in range(1,6)]).items(): out.append(dict(tag=t,kind='MS',x=p[0],y=p[1],deg=None,dist=round(dist)))
for t,(p,dist) in match(d['dpi'],['DPI-1','DPI-2','DPI-3']).items(): out.append(dict(tag=t,kind='DPI',x=p[0],y=p[1],deg=None,dist=round(dist)))
for t,(p,dist) in match(d['acd'],['AC-EXT-1','AC-EXT-2']).items(): out.append(dict(tag=t,kind='AC',x=p[0],y=p[1],deg=None,dist=round(dist)))
out.append(dict(tag='AC-EXT-3',kind='AC',x=1242,y=968,deg=None,dist=0))
out.append(dict(tag='Intercom-1',kind='IC',x=1268,y=990,deg=None,dist=0))
for o in out:
  x,y=o['x'],o['y']
  if 1432<=x and 381<=y<=1098: o['sheet']='B03'
  elif 459<=x<=1521 and y>=880: o['sheet']='B02'
  else: o['sheet']='B01'
json.dump(out,open('devsld.json','w'),indent=0)
for o in sorted(out,key=lambda o:(o['sheet'],o['tag'])): print(o['sheet'],o['tag'],round(o['x']),round(o['y']),o['deg'],o['dist'])
