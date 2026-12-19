import pymupdf, json, math, re
import numpy as np
from scipy.optimize import linear_sum_assignment
p=pymupdf.open('../originals/design.pdf')[0]
def key(c): return tuple(round(v,2) for v in c) if c else None
cams=[];tris=[];ms=[];fe=[];dpi=[];acd=[];other=[]
seen=set()
for dr in p.get_drawings():
  r=dr['rect']; f=key(dr.get('fill')); s=key(dr.get('color'))
  sig=(round(r.x0,1),round(r.y0,1),round(r.x1,1),round(r.y1,1),f,s)
  if sig in seen: continue
  seen.add(sig)
  if (r.x0>1820 and r.y0<260) or (r.x0<420 and r.y0<160) or (r.x0>2170 and 380<r.y0<800) or (r.x0>1990 and r.y0>1160): continue
  cx,cy=(r.x0+r.x1)/2,(r.y0+r.y1)/2; n=len(dr['items'])
  if f==(1.0,1.0,0.0) and n==4: cams.append((cx,cy))
  elif f==(1.0,1.0,0.0) and n==3: tris.append((cx,cy))
  elif f==(0.92,0.44,0.05) and r.width>15: ms.append((cx,cy,r.width))
  elif f==(0.49,0.39,0.62): fe.append((cx,cy))
  elif f is None and s==(0.0,0.69,0.31) and r.width>8: dpi.append((cx,cy,r.width,r.height))
  elif s==(1.0,0.0,0.0) and r.width>8 and r.width<40: acd.append((cx,cy,r.width,r.height,f))
  else: other.append((cx,cy,r.width,r.height,f,s))
ms=[m for m in ms]
print('cams',len(cams),'tris',len(tris),'ms',len(ms),'fe',len(set(fe)),'dpi',len(dpi),'acd',len(acd))
print('ms',ms[:12]); print('acd',acd)
texts=[]
for b in p.get_text('dict')['blocks']:
  for l in b.get('lines',[]):
    t=''.join(s['text'] for s in l['spans']).strip().replace(' ','')
    bb=l['bbox']
    if re.match(r'^(INT|EXT|MS-EXT|AC-EXT|AC-INT|DPI|Intercom)-?\d+$',t) or t.startswith('INT-FE'): texts.append((t,(bb[0]+bb[2])/2,(bb[1]+bb[3])/2))
print(sorted(t[0] for t in texts))
json.dump(dict(cams=cams,tris=tris,ms=ms,fe=list(set(fe)),dpi=dpi,acd=[a[:4] for a in acd],texts=texts),open('pairhs.json','w'))
