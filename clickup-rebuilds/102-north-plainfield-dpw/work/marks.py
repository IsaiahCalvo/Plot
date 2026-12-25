# Camera spots, cone headings (apex nearest the camera -> far centroid) and plan picture from the System Surveyor aerial layout.
import pymupdf as fitz, math, json
d=fitz.open('../originals/layout.pdf'); p=d[0]
info=[k for k in p.get_image_info(xrefs=True) if k['xref']==31][0]; R=fitz.Rect(info['bbox']); print(R)
n=fitz.open(); q=n.new_page(width=R.width,height=R.height); q.insert_image(q.rect,pixmap=fitz.Pixmap(d,31)); n.save('clean.pdf',garbage=3,deflate=True)
cams={'MCAM-001':(373.5,463),'MCAM-002':(778.5,773.5),'FCAM-001':(820.5,348),'FCAM-002':(853.5,338),'FCAM-003':(364.5,478),'FCAM-004':(348.5,473)}
wedges=[]
for dr in p.get_drawings():
    fl=tuple(round(v,2) for v in (dr.get('fill') or ())); r=dr['rect']
    if r.width<40 or fl in ((1.0,1.0,1.0),(0.5,0.5,0.5)) or not fl or r.x0>1410: continue
    pts=[pt for it in dr['items'] for pt in it[1:] if isinstance(pt,fitz.Point)]
    wedges.append((fl,pts))
out={k:[] for k in cams}
for fl,pts in wedges:
    # apex: camera closest to any vertex
    best=min(((math.dist((pt.x,pt.y),c),k) for pt in pts for k,c in cams.items()))
    k=best[1]; c=cams[k]
    far=[pt for pt in pts if math.dist((pt.x,pt.y),c)>20]
    cx=sum(pt.x for pt in far)/len(far); cy=sum(pt.y for pt in far)/len(far)
    h=round(math.degrees(math.atan2(cx-c[0],-(cy-c[1]))))%360
    rng=max(math.dist((pt.x,pt.y),c) for pt in pts)
    out[k].append(dict(color=fl,heading=h,range_pt=round(rng),apexdist=round(best[0],1)))
for k,v in out.items(): print(k,v)
json.dump(dict(R=list(R),cams=cams,cones=out),open('marks.json','w'),indent=1,default=str)
