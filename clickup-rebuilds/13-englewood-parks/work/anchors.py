import pymupdf as fitz, json, re, math
d=fitz.open('/mnt/project-files/clickup-rebuilds/13-englewood-parks/originals/cameras.pdf')
spans=json.load(open('/mnt/project-files/clickup-rebuilds/13-englewood-parks/work-spans.json'))
order=['rink','mackay-park','mackay-office','glenbrook','garrett','denning']
res={}
for i,n in enumerate(order):
  B=fitz.Rect(spans[n]['bbox']); p=d[i]
  anc=[]
  for dr in p.get_drawings():
    r=dr['rect']
    if B.contains(r) and 5<=r.width<=14 and abs(r.width-r.height)<1.5:
      c=((r.x0+r.x1)/2-B.x0,(r.y0+r.y1)/2-B.y0)
      if all(math.dist(c,a)>3 for a in anc): anc.append(c)
  sp=spans[n]['spans']
  labels=[s for s in sp if re.match(r'^(MS-)?(EXT|INT|AP)-\d+$',s[0])]
  models=[s for s in sp if re.match(r'^C[A-Z]\d\d',s[0]) or s[0]=='NS-5AC']
  devs=[]; used=set()
  for L in labels:
    lc=((L[1]+L[3])/2,(L[2]+L[4])/2)
    m=min(models,key=lambda s:math.dist(lc,((s[1]+s[3])/2,(s[2]+s[4])/2)))
    cand=sorted([(math.dist(lc,a),k) for k,a in enumerate(anc) if k not in used])
    a=None
    if cand and cand[0][0]<60: used.add(cand[0][1]); a=anc[cand[0][1]]
    devs.append({'tag':L[0],'model':m[0],'at':[round(x,1) for x in (a or lc)],'anchored':a is not None,'dist':round(cand[0][0],1) if cand else None})
  res[n]={'size':spans[n]['size'],'devices':devs,'unusedAnchors':[anc[k] for k in range(len(anc)) if k not in used]}
  print(n,len(anc),'anchors')
  for dv in devs: print('   ',dv)
json.dump(res,open('/mnt/project-files/clickup-rebuilds/13-englewood-parks/work/devices.json','w'),indent=1)
