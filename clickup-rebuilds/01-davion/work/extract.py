import pymupdf as fitz, re, json, sys
V='/mnt/project-files/clickup-rebuilds/01-davion/originals/davion_design_doc_v1061326.pdf'
v=fitz.open(V)[0]
dr=v.get_drawings()
def key(c): return tuple(round(x,2) for x in c) if c else None
LEG=2090  # legend starts at x>LEG
def clusters(pred, gap=4):
    rs=[fitz.Rect(d['rect']) for d in dr if pred(d) and not (d['rect'].x0>LEG and d['rect'].y1<640)]
    groups=[]
    for r in rs:
        hit=[g for g in groups if any((abs(r.x0-q.x0)<9999) and fitz.Rect(q.x0-gap,q.y0-gap,q.x1+gap,q.y1+gap).intersects(r) for q in g)]
        if hit:
            m=hit[0]
            for h in hit[1:]: m.extend(h); groups.remove(h)
            m.append(r)
        else: groups.append([r])
    out=[]
    for g in groups:
        u=fitz.Rect(g[0])
        for q in g[1:]: u|=q
        out.append(u)
    return out
def F(fill,stroke): return lambda d: key(d.get('fill'))==fill and key(d.get('color'))==stroke
cams={'CY53/CH53':clusters(F((0.92,0.44,0.05),(0.0,0.0,0.0))),
      'CM42':clusters(F((1.0,1.0,0.0),(0.0,0.0,0.0))),
      'CD43':clusters(F((0.93,0.0,0.0),(0.0,0.0,0.0)))}
for k,g in cams.items(): print(k,len(g),[ (round(r.x0),round(r.y0),round(r.width),round(r.height)) for r in g][:60])
readers=clusters(F((0.0,0.44,0.75),(0.0,0.0,0.0)))
dpi=clusters(F((0.0,0.44,0.75),(0.0,0.12,0.38)),gap=0)
mot=clusters(lambda d: key(d.get('fill'))==(0.72,0.87,0.91))
exp=clusters(lambda d: key(d.get('fill'))==(0.57,0.8,0.86))
print('readers',len(readers),'dpi',len(dpi),'motion',len(mot),'exp',len(exp))
# images for AC door hatch
acd=[]
for im in v.get_images():
    if im[2]==16:
        rr=v.get_image_rects(im[0])
        # cluster tiles
        g=[]
        for r in rr:
            if r.x0>LEG and r.y1<640: continue
            h=[x for x in g if fitz.Rect(x.x0-7,x.y0-7,x.x1+7,x.y1+7).intersects(r)]
            if h:
                m=h[0]
                for o in h[1:]:
                    m.include_rect(o); g.remove(o)
                m.include_rect(r)
            else: g.append(fitz.Rect(r))
        acd=g
print('acdoors',len(acd),[(round(r.x0),round(r.y0)) for r in acd])
words=v.get_text('words')
labels=[(w[4],(w[0]+w[2])/2,(w[1]+w[3])/2) for w in words if re.match(r'^(IPC-\d-\d+|IDS-\d+|AC-\d+|IDS-AC-\d+)$',w[4])]
seen={};L=[]
for t,x,y in labels:
    if t in seen: continue
    seen[t]=1; L.append((t,x,y))
json.dump({'cams':{k:[[r.x0,r.y0,r.x1,r.y1] for r in g] for k,g in cams.items()},'readers':[[r.x0,r.y0,r.x1,r.y1] for r in readers],'dpi':[[r.x0,r.y0,r.x1,r.y1] for r in dpi],'motion':[[r.x0,r.y0,r.x1,r.y1] for r in mot],'exp':[[r.x0,r.y0,r.x1,r.y1] for r in exp],'acdoors':[[r.x0,r.y0,r.x1,r.y1] for r in acd],'labels':L},open('/mnt/project-files/clickup-rebuilds/01-davion/work/raw.json','w'))
print(len(L))
