import pymupdf as f, re, json, sys
from scipy.optimize import linear_sum_assignment
import numpy as np
d=f.open(sys.argv[1]);p=d[6]
icons=[];taps=[]
for g in p.get_drawings():
  fl=g.get('fill'); r=g['rect']
  if not fl or r.x0>2300: continue
  k=tuple(round(x,2) for x in fl); n=len(g['items'])
  c=((r.x0+r.x1)/2,(r.y0+r.y1)/2)
  if k==(0.0,0.44,0.75) and n==12 and r.width<30: icons.append(('dome',c))
  elif k==(0.49,0.39,0.62) and n==12 and r.width<30: icons.append(('lp',c))
  elif k==(0.0,0.44,0.75) and n==3: icons.append(('pan',c))
  elif k==(0.0,0.12,0.38) and n==1 and round(r.width)==19: taps.append(c)
ws=p.get_text('words'); labels=[]
for i,w in enumerate(ws):
  if w[4] in('DM-','PAN-') and i+1<len(ws) and ws[i+1][4].startswith('ANT-'):
    labels.append((w[4]+ws[i+1][4],((w[0]+ws[i+1][2])/2,(w[1]+ws[i+1][3])/2)))
print(len(icons),len(labels),len(taps),file=sys.stderr)
C=np.zeros((len(labels),len(icons)))
for i,(t,lc) in enumerate(labels):
  for j,(k,ic) in enumerate(icons):
    pen=0 if (t.startswith('PAN')==(k=='pan')) else 1e4
    C[i,j]=((lc[0]-ic[0])**2+(lc[1]-ic[1])**2)**.5+pen
ri,ci=linear_sum_assignment(C)
out=[]
for i,j in zip(ri,ci):
  k,ic=icons[j]; t=labels[i][0]
  td=min(((ic[0]-x)**2+(ic[1]-y)**2)**.5 for x,y in taps)
  out.append(dict(label=t,kind=k,x=round(ic[0],1),y=round(ic[1],1),dist=round(C[i,j],1),tapd=round(td,1)))
out.sort(key=lambda o:int(o['label'].split('-')[-1]))
for o in out: print(o)
json.dump(dict(spots=out,taps=taps),open(sys.argv[2],'w'),indent=1)
