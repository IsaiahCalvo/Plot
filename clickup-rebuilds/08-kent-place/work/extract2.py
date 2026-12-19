import pymupdf as fitz, json, re, math
d=fitz.open('/mnt/project-files/clickup-rebuilds/08-kent-place/originals/design.pdf')
raw=json.load(open('raw.json'))
hx=lambda f:'%02x%02x%02x'%tuple(int(v*255) for v in f) if f else None
FILL={'INT':'ffff00','EXT':'ff0000','FE':'7d639e','MS':'ea6f0d'}
def kind(t):
  t=t.replace(' ','')
  for k,pre in [('MS','MS-EXT'),('FE','INT-FE'),('INT','INT'),('EXT','EXT'),('AC','AC-D'),('IC','Intercom')]:
    if t.startswith(pre): return k
out={}
for pi in range(3):
  p=d[pi]; imgb=[im['bbox'] for im in p.get_image_info() if im['width']>2000][0]
  inplan=lambda x,y: imgb[0]<x<imgb[2] and imgb[1]<y<min(imgb[3],1584) and not (x>2150 and y<420)
  circ={k:[] for k in FILL}; tri={k:[] for k in FILL}; ic=[]; ac=[]; ms=[]
  for g in p.get_drawings():
    r=g['rect']; f=hx(g.get('fill')); s=hx(g.get('color'))
    cx,cy=(r.x0+r.x1)/2,(r.y0+r.y1)/2
    if not inplan(cx,cy) or r.width>80 or r.height>80: continue
    big=r.width>40 or r.height>40
    types=''.join(it[0] for it in g['items'])
    for k,fc in ([] if big else FILL.items()):
      if f==fc and s=='000000':
        if 'c' in types and abs(r.width-r.height)<1.5: circ[k].append((cx,cy,r.width))
        elif 'l' in types: tri[k].append((cx,cy))
    if not big and f=='ffff00' and s=='789340': ic.append((cx,cy))
    if s=='ff0000' and f is None: ac.append([r.x0,r.y0,r.x1,r.y1])
  # merge AC rect clusters
  cl=[]
  for x in ac:
    for c in cl:
      if x[0]<c[2]-0.5 and x[2]>c[0]+0.5 and x[1]<c[3]-0.5 and x[3]>c[1]+0.5:
        c[:]=[min(c[0],x[0]),min(c[1],x[1]),max(c[2],x[2]),max(c[3],x[3])];break
    else: cl.append(list(x))
  acs=[((c[0]+c[2])/2,(c[1]+c[3])/2) for c in cl]
  # multisensor: orange square symbol center = orange circle? use orange shapes cluster
  pts={'AC':acs,'IC':ic}
  for k in FILL:
    # camera point: circle of the fill; for MS/FE take the largest circle cluster
    cs=sorted(circ[k],key=lambda c:-c[2]); keep=[]
    for c in cs:
      if all(math.dist(c[:2],q[:2])>3 for q in keep): keep.append(c)
    pts[k]=[(c[0],c[1]) for c in keep]
  words=[w for w in raw[str(pi+1)]['words'] if inplan(*((w['bbox'][0]+w['bbox'][2])/2,(w['bbox'][1]+w['bbox'][3])/2))]
  # global greedy
  pairs=[]
  for wi,w in enumerate(words):
    k=kind(w['t']); c=((w['bbox'][0]+w['bbox'][2])/2,(w['bbox'][1]+w['bbox'][3])/2)
    for si,s in enumerate(pts[k]): pairs.append((math.dist(c,s),wi,si,k))
  pairs.sort(); uw=set(); us=set(); res={}
  for dd,wi,si,k in pairs:
    if wi in uw or (k,si) in us: continue
    uw.add(wi); us.add((k,si))
    s=pts[k][si]
    # aim: nearest triangle of same fill
    head=None
    if k in tri and tri[k]:
      t=min(tri[k],key=lambda t:math.dist(t,s))
      if math.dist(t,s)<15: head=round((math.degrees(math.atan2(t[0]-s[0],-(t[1]-s[1])))+360)%360)
    res[wi]={'tag':words[wi]['t'].replace(' ',''),'kind':k,'sym':[round(s[0],1),round(s[1],1)],'dist':round(dd,1),'heading':head}
  un=[w['t'] for i,w in enumerate(words) if i not in uw]
  print('page',pi+1,{k:len(v) for k,v in pts.items()},'words',len(words),'unmatched',un,'far',[(r['tag'],r['dist']) for r in res.values() if r['dist']>40])
  out[pi+1]={'img':imgb,'devices':sorted(res.values(),key=lambda r:r['tag'])}
json.dump(out,open('matched.json','w'),indent=0)
