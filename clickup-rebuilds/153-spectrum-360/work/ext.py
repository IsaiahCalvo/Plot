import fitz, json, collections, sys
p=fitz.open(sys.argv[1])[0]
K={(0.92,0.22,0.16):'CD53',(0.96,0.58,0.0):'CB62',(0.02,0.35,0.05):'G'}
out=[]
for dr in p.get_drawings():
    f=dr.get('fill')
    if not f: continue
    k=K.get(tuple(round(x,2) for x in f))
    if not k: continue
    r=dr['rect']; n=len(dr['items'])
    if r.y1>1450 or r.x0>2750: continue
    if k=='G':
        if n==32 and r.width>40: k='CH63'
        elif n==14 and r.height>50: k='TD53'
        elif 27<=n<=30 and max(r.width,r.height)>20: k='CD63'
        else: continue
    elif not(27<=n<=30): continue
    cx,cy=(r.x0+r.x1)/2,(r.y0+r.y1)/2
    if any(o[0]==k and abs(o[1]-cx)<3 and abs(o[2]-cy)<3 for o in out): continue
    out.append((k,round(cx,1),round(cy,1),round(r.width),round(r.height)))
print(collections.Counter(o[0] for o in out))
json.dump(out,open(sys.argv[2],'w'))
