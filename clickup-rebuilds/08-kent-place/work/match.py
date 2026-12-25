import json, math, re
r=json.load(open('raw.json'))
# symbol fill/stroke per label kind
SYM={'INT':[('ffff00','000000')],'EXT':[('ff0000','000000')],'FE':[('7d639e','000000')],'MS':[('ea6f0d','000000')],'IC':[('ffff00','789340')]}
LAB={'INT':('ffff00','ffff00'),'AC':('ff0000','c00000'),'EXT':('ffffff','c00000'),'FE':('ffffff','6f2f9f'),'MS':('ffffff','ea6f0d')}
def kind(t):
  t=t.replace(' ','')
  if t.startswith('MS-EXT'): return 'MS'
  if t.startswith('INT-FE'): return 'FE'
  if t.startswith('INT'): return 'INT'
  if t.startswith('EXT'): return 'EXT'
  if t.startswith('AC-D'): return 'AC'
  if t.startswith('Intercom'): return 'IC'
def cen(b): return ((b[0]+b[2])/2,(b[1]+b[3])/2)
def cluster(rects,gap=3):
  cl=[]
  for x in rects:
    for c in cl:
      if x[0]<=c[2]+gap and x[2]>=c[0]-gap and x[1]<=c[3]+gap and x[3]>=c[1]-gap:
        c[0]=min(c[0],x[0]);c[1]=min(c[1],x[1]);c[2]=max(c[2],x[2]);c[3]=max(c[3],x[3]);break
    else: cl.append(list(x))
  # merge pass
  changed=True
  while changed:
    changed=False
    for i in range(len(cl)):
      for j in range(i+1,len(cl)):
        a,b=cl[i],cl[j]
        if a[0]<=b[2]+gap and a[2]>=b[0]-gap and a[1]<=b[3]+gap and a[3]>=b[1]-gap:
          cl[i]=[min(a[0],b[0]),min(a[1],b[1]),max(a[2],b[2]),max(a[3],b[3])];cl.pop(j);changed=True;break
      if changed: break
  return cl
out={}
for p,pg in r.items():
  dr=pg['drawings']
  res=[]
  syms={}
  for k,pairs in SYM.items():
    rects=[d['r'] for d in dr if (d['fill'],d['stroke']) in pairs]
    syms[k]=[c for c in cluster(rects,1) if (c[2]-c[0])<40 and (c[3]-c[1])<40]
  # AC door symbols: hatched pink box = white fill/c00000 stroke? use stroke c00000 non-label
  acr=[d['r'] for d in dr if d['stroke']=='ff0000' and d['fill'] is None]
  syms['AC']=cluster(acr,1)
  used={k:set() for k in syms}
  words=sorted(pg['words'],key=lambda w:w['t'])
  for w in words:
    k=kind(w['t']); c=cen(w['bbox'])
    best=None
    for i,s in enumerate(syms.get(k,[])):
      if i in used[k]: continue
      d=math.dist(c,cen(s))
      if best is None or d<best[0]: best=(d,i)
    if best:
      used[k].add(best[1]); s=syms[k][best[1]]
      res.append({'tag':w['t'].replace(' ',''),'kind':k,'label':[round(v,1) for v in c],'sym':[round(v,1) for v in cen(s)],'symbox':s,'dist':round(best[0],1)})
    else: res.append({'tag':w['t'],'kind':k,'label':c,'sym':None})
  print('page',p,{k:len(v) for k,v in syms.items()}, 'far:',[(x['tag'],x['dist']) for x in res if x.get('dist',0)>45])
  out[p]=res
json.dump(out,open('matched.json','w'),indent=0)
