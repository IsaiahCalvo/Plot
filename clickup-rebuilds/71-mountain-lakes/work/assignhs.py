import json, math, numpy as np, pymupdf
from scipy.optimize import linear_sum_assignment
d=json.load(open('pairhs.json'))
drop={('AC-EXT-3',811),('AC-INT-1',811),('AC-EXT-6',666),('AC-EXT-7',827),('AC-EXT-1',1423),('DPI-15',677)}
T={}
for t,x,y in d['texts']:
  if (t,round(x)) in drop: continue
  if t=='INT-2' and round(x)==728: t='INT-15'
  T[t]=(x,y)
T['DPI-1']=(1579,715);T['DPI-2']=(1579,730);T['DPI-5']=(640,970);T['DPI-6']=(700,970)
def match(points, tags):
  C=np.array([[math.hypot(px-T[t][0],py-T[t][1]) for t in tags] for (px,py,*_) in points])
  r,c=linear_sum_assignment(C); return {tags[j]:(points[i],C[i,j]) for i,j in zip(r,c)}
out=[]
cams=d['cams']; tris=d['tris']; heads=[]
for cx,cy in cams:
  tx,ty=min(tris,key=lambda t:math.hypot(t[0]-cx,t[1]-cy))
  heads.append((cx,cy,round(math.degrees(math.atan2(tx-cx,-(ty-cy)))%360)))
intt=[t for t in T if t.startswith('INT-') and not t.startswith('INT-FE')]
print('int tags',len(intt),'cams',len(heads))
m=match(heads,intt)
for t,(p,dist) in m.items(): out.append(dict(tag=t,kind='INT',x=p[0],y=p[1],deg=p[2],dist=round(dist)))
ms=d['ms']; cl=[]
for x,y,w in ms:
  if x>2150 and y<320: continue
  for c in cl:
    if math.hypot(c[0]-x,c[1]-y)<30: break
  else: cl.append((x,y))
cents=[]
for c in cl:
  pts=[(x,y) for x,y,w in ms if math.hypot(c[0]-x,c[1]-y)<30]
  cents.append((sum(p[0] for p in pts)/len(pts),sum(p[1] for p in pts)/len(pts)))
print('ms clusters',len(cents))
m=match(cents,[f'MS-EXT-{i}' for i in range(1,9)])
for t,(p,dist) in m.items(): out.append(dict(tag=t,kind='MS',x=p[0],y=p[1],deg=None,dist=round(dist)))
m=match(d['fe'],[f'INT-FE-{i}' for i in range(1,7)])
for t,(p,dist) in m.items(): out.append(dict(tag=t,kind='FE',x=p[0],y=p[1],deg=None,dist=round(dist)))
dp=[x for x in d['dpi'] if not (x[0]>2150 and x[1]<400)]
dt=[t for t in T if t.startswith('DPI')]
m=match(dp,dt)
for t,(p,dist) in m.items(): out.append(dict(tag=t,kind='DPI',x=p[0],y=p[1],deg=None,dist=round(dist)))
at=[t for t in T if t.startswith('AC-')]
m=match(d['acd'],at)
for t,(p,dist) in m.items(): out.append(dict(tag=t,kind='AC',x=p[0],y=p[1],deg=None,dist=round(dist)))
p=pymupdf.open('../originals/design.pdf')[0]
for e in ('EXT-1','EXT-2'):
  ex,ey=T[e]; best=[]
  for dr in p.get_drawings():
    r=dr['rect']; f=dr.get('fill')
    if f and f[0]>0.9 and f[1]<0.3 and f[2]<0.3 and math.hypot((r.x0+r.x1)/2-ex,(r.y0+r.y1)/2-ey)<60: best.append((round((r.x0+r.x1)/2),round((r.y0+r.y1)/2),len(dr['items']),round(r.width)))
  print(e,'label',[round(v) for v in T[e]],best)
json.dump(out,open('devshs.json','w'),indent=0)
for o in sorted(out,key=lambda o:(o['kind'],o['dist'])): print(o['tag'],round(o['x']),round(o['y']),o['deg'],o['dist'])
