import pymupdf, json, math, re
p=pymupdf.open('../originals/design.pdf')[1]
cols={(1.0,1.0,0.0):'Y',(0.92,0.44,0.05):'MS',(0.49,0.39,0.62):'FE',(1.0,0.0,0.0):'R',(1.0,0.75,0.0):'O',(0.0,0.44,0.75):'B',(0.0,0.69,0.94):'LB'}
shapes=[]
for dr in p.get_drawings():
  f=dr.get('fill')
  if not f: continue
  k=cols.get(tuple(round(v,2) for v in f))
  if not k: continue
  r=dr['rect']
  if r.x0>1700 and r.y0<450: continue  # legend
  if r.x0<420 and r.y0<130: continue
  shapes.append(dict(k=k,x=(r.x0+r.x1)/2,y=(r.y0+r.y1)/2,w=r.width,h=r.height,n=len(dr['items'])))
texts=[]
for b in p.get_text('dict')['blocks']:
  for l in b.get('lines',[]):
    t=''.join(s['text'] for s in l['spans']).strip()
    if re.match(r'^(INT|EXT|MS-EXT|INT-FE|AC-EXT|AC-INT|DPI|Intercom)[- ]?\d',t):
      bb=l['bbox']; texts.append(dict(t=t.replace(' ',''),x=(bb[0]+bb[2])/2,y=(bb[1]+bb[3])/2))
json.dump(dict(shapes=shapes,texts=texts),open('marks.json','w'))
print(len(shapes),len(texts))
for s in shapes:
  if s['k'] in ('Y','MS','FE'): print(s)
