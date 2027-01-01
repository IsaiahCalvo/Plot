import pymupdf, collections, json, re
p=pymupdf.open('../originals/design.pdf')[0]
def key(c): return tuple(round(v,2) for v in c) if c else None
c=collections.Counter(); items=collections.defaultdict(list); seen=set()
for dr in p.get_drawings():
  r=dr['rect']; f=key(dr.get('fill')); s=key(dr.get('color'))
  if r.x0>2150: continue
  sig=(round(r.x0),round(r.y0),round(r.x1),round(r.y1),f)
  if sig in seen: continue
  seen.add(sig)
  k=(f,s,len(dr['items']),round(r.width),round(r.height))
  c[k]+=1; items[k].append((round((r.x0+r.x1)/2),round((r.y0+r.y1)/2)))
for k,v in sorted(c.items(),key=lambda x:-x[1])[:40]: print(v,k, items[k][:3])
json.dump({str(k):v for k,v in items.items()},open('marks.json','w'))
