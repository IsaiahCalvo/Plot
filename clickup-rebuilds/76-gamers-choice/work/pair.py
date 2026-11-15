import pymupdf, json, math, re
import numpy as np
from scipy.optimize import linear_sum_assignment
p=pymupdf.open('../originals/layout.pdf')[0]
def key(c): return tuple(round(v,2) for v in c) if c else None
Y=(1.0,1.0,0.0); G=(0.57,0.82,0.31)
circ={Y:[],G:[]}; tri={Y:[],G:[]}; other=[]
seen=set()
for dr in p.get_drawings():
  r=dr['rect']; f=key(dr.get('fill')); s=key(dr.get('color'))
  if r.x0<315 or r.x1>2120 or r.y0<200 or r.y1>1240: continue
  sig=(round(r.x0),round(r.y0),round(r.x1),round(r.y1),f)
  if sig in seen: continue
  seen.add(sig)
  cx,cy=(r.x0+r.x1)/2,(r.y0+r.y1)/2; n=len(dr['items'])
  if f in circ and n==4: circ[f].append((cx,cy))
  elif f in tri and n==3: tri[f].append((cx,cy))
  else: other.append((round(cx),round(cy),round(r.width),round(r.height),f,s,n))
T=[]; tseen=set()
for b in p.get_text('dict')['blocks']:
  for l in b.get('lines',[]):
    t=''.join(s['text'] for s in l['spans']).strip().replace(' ','')
    bb=l['bbox']; x,y=(bb[0]+bb[2])/2,(bb[1]+bb[3])/2
    if re.match(r'^(C|D|PB|AP)-1-\d+$',t) or t in('KP','MDF'):
      k=(t,round(x/5),round(y/5))
      if k in tseen: continue
      tseen.add(k); T.append((t,x,y))
print(len(circ[Y]),len(tri[Y]),len(circ[G]),len(tri[G]))
print(sorted(T))
def match(points,tags):
  C=np.array([[math.hypot(px-tx,py-ty) for (_,tx,ty) in tags] for (px,py,*_) in points])
  r,c=linear_sum_assignment(C); return [(tags[j][0],points[i],round(C[i,j])) for i,j in zip(r,c)]
out=[]
camtags=[t for t in T if t[0].startswith('C-')]
pts=[]
for col,kind in ((Y,'CD53'),(G,'CM42')):
  for cx,cy in circ[col]:
    tx,ty=min(tri[col],key=lambda t:math.hypot(t[0]-cx,t[1]-cy))
    pts.append((cx,cy,round(math.degrees(math.atan2(tx-cx,-(ty-cy))))%360,kind))
for t,pt,dist in match(pts,camtags): out.append(dict(tag=t,kind=pt[3],x=pt[0],y=pt[1],deg=pt[2],dist=dist))
for o in sorted(out,key=lambda o:o['tag']): print(o)
json.dump(dict(cams=out,texts=T,other=other),open('pair.json','w'))
