import json, math, numpy as np, pymupdf
from scipy.optimize import linear_sum_assignment
d=json.load(open('pair.json'))
T={t:(x,y) for t,x,y in d['texts']}
def match(points, tags):
  C=np.array([[math.hypot(px-T[t][0],py-T[t][1]) for t in tags] for (px,py,*_) in points])
  r,c=linear_sum_assignment(C); return {tags[j]:(points[i],C[i,j]) for i,j in zip(r,c)}
out=[]
# fixed cams with heading
cams=d['cams']; tris=d['tris']
heads=[]
for cx,cy in cams:
  tx,ty=min(tris,key=lambda t:math.hypot(t[0]-cx,t[1]-cy))
  heads.append((cx,cy,round(math.degrees(math.atan2(tx-cx,-(ty-cy)))%360)))
m=match(heads,[f'INT-{i}' for i in range(1,21)])
for t,(p,dist) in m.items(): out.append(dict(tag=t,kind='INT',x=p[0],y=p[1],deg=p[2],dist=round(dist)))
# multisensors: cluster 4 parts
ms=d['ms']; cl=[]
for x,y,w in ms:
  for c in cl:
    if math.hypot(c[0]-x,c[1]-y)<30: break
  else: cl.append((x,y))
cents=[]
for c in cl:
  pts=[(x,y) for x,y,w in ms if math.hypot(c[0]-x,c[1]-y)<30]
  cents.append((sum(p[0] for p in pts)/len(pts),sum(p[1] for p in pts)/len(pts)))
m=match(cents,[f'MS-EXT-{i}' for i in range(1,9)])
for t,(p,dist) in m.items(): out.append(dict(tag=t,kind='MS',x=p[0],y=p[1],deg=None,dist=round(dist)))
m=match(d['fe'],[f'INT-FE-{i}' for i in range(1,4)])
for t,(p,dist) in m.items(): out.append(dict(tag=t,kind='FE',x=p[0],y=p[1],deg=None,dist=round(dist)))
dt=[t for t in T if t.startswith('DPI')]
m=match(d['dpi'],dt)
for t,(p,dist) in m.items(): out.append(dict(tag=t,kind='DPI',x=p[0],y=p[1],deg=None,dist=round(dist)))
at=[t for t in T if t.startswith('AC-')]
m=match(d['acd'],at)
for t,(p,dist) in m.items(): out.append(dict(tag=t,kind='AC',x=p[0],y=p[1],deg=None,dist=round(dist)))
# EXT-1 red camera
p=pymupdf.open('../originals/design.pdf')[1]
ex,ey=T['EXT-1']; best=[]
for dr in p.get_drawings():
  r=dr['rect']; f=dr.get('fill')
  if f and f[0]>0.9 and f[1]<0.3 and math.hypot((r.x0+r.x1)/2-ex,(r.y0+r.y1)/2-ey)<60: best.append(((r.x0+r.x1)/2,(r.y0+r.y1)/2,len(dr['items']),r.width))
print('EXT1 shapes',best, 'label',T['EXT-1'],'Intercom',T['Intercom-1'])
json.dump(out,open('devs.json','w'),indent=0)
for o in sorted(out,key=lambda o:o['tag']): print(o['tag'],round(o['x']),round(o['y']),o['deg'],o['dist'])
