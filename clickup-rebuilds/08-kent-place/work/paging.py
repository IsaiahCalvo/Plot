import pymupdf as fitz, json
from collections import Counter, defaultdict
p=fitz.open('../originals/paging-1st-floor.pdf')[0]
hx=lambda f:'%02x%02x%02x'%tuple(int(v*255) for v in f) if f else None
by=defaultdict(list)
for g in p.get_drawings():
  r=g['rect']; f=hx(g.get('fill')) or hx(g.get('color'))
  if f and f not in ('ffffff','000000') and r.width<10 and r.height<10 and (r.width>0 or r.height>0):
    by[f].append([r.x0,r.y0,r.x1,r.y1])
def cluster(rs,gap=0.6):
  cl=[]
  for x in rs:
    hit=[c for c in cl if x[0]<=c[2]+gap and x[2]>=c[0]-gap and x[1]<=c[3]+gap and x[3]>=c[1]-gap]
    m=list(x)
    for c in hit:
      cl.remove(c); m=[min(m[0],c[0]),min(m[1],c[1]),max(m[2],c[2]),max(m[3],c[3])]
    cl.append(m)
  return cl
out={}
for f,rs in by.items():
  cl=[c for c in cluster(rs) if (c[2]-c[0])>1 and (c[3]-c[1])>1]
  sz=Counter((round(c[2]-c[0]),round(c[3]-c[1])) for c in cl)
  print(f,len(rs),len(cl),sz.most_common(5))
  out[f]=cl
json.dump(out,open('paging-raw.json','w'))
