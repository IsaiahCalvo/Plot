import pymupdf as fitz, json, math
v=fitz.open('/mnt/project-files/clickup-rebuilds/01-davion/originals/davion_design_doc_v1061326.pdf')[0]
dr=v.get_drawings()
M=json.load(open('matched.json'))
def key(c): return tuple(round(x,2) for x in c) if c else None
col={'IPC-1':(1.0,1.0,0.0),'IPC-2':(0.93,0.0,0.0),'IPC-3':(0.92,0.44,0.05),'IPC-4':(0.92,0.44,0.05)}
out={}
for m in M:
    l=m['label']
    if not l.startswith('IPC'): continue
    b=fitz.Rect(m['box']); c=col[l[:5]]
    items=[d for d in dr if key(d.get('fill'))==c and fitz.Rect(d['rect']).intersects(b+(-1,-1,1,1))]
    if not items: continue
    hub=min(items,key=lambda d: d['rect'].width*d['rect'].height)['rect']
    # area-weighted centroid of all items
    A=sum(d['rect'].width*d['rect'].height for d in items)
    cx=sum((d['rect'].x0+d['rect'].x1)/2*d['rect'].width*d['rect'].height for d in items)/A
    cy=sum((d['rect'].y0+d['rect'].y1)/2*d['rect'].width*d['rect'].height for d in items)/A
    hx,hy=(hub.x0+hub.x1)/2,(hub.y0+hub.y1)/2
    dx,dy=cx-hx,cy-hy
    h=round(math.degrees(math.atan2(dx,-dy)))%360
    out[l]={'heading':h,'mag':round(math.hypot(dx,dy),1),'n':len(items)}
json.dump(out,open('headings.json','w'),indent=0)
for k in sorted(out,key=lambda s:(int(s.split('-')[1]),int(s.split('-')[2]))): print(k,out[k])
