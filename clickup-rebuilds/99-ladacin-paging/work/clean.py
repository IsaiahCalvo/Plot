# Clean plan: the scanned sheet picture (xref 29) as placed, without System Surveyor markers; speaker spots from the marker circles.
import pymupdf as fitz, json, math, re
d=fitz.open('../originals/layout.pdf'); p=d[0]
info=[k for k in p.get_image_info(xrefs=True) if k['xref']==29][0]; R=fitz.Rect(info['bbox']); print(R, info['transform'])
n=fitz.open(); q=n.new_page(width=R.width,height=R.height)
pix=fitz.Pixmap(d,29); q.insert_image(q.rect,pixmap=pix)
n.save('clean.pdf',garbage=3,deflate=True)
MODEL={(0.8,0.0,0.99):'CSD2X2VRU',(0.95,0.39,0.07):'A6TW',(0.9,0.0,0.24):'SPT15A'}
marks=[]
for dr in p.get_drawings():
    f=tuple(round(v,2) for v in (dr.get('fill') or ())); r=dr['rect']
    if f in MODEL and round(r.width)==21: marks.append((MODEL[f],((r.x0+r.x1)/2,(r.y0+r.y1)/2)))
labels=[(w[4],((w[0]+w[2])/2,(w[1]+w[3])/2)) for w in p.get_text('words') if re.fullmatch(r'SPK-\d+',w[4])]
out=[]
for m,c in marks:
    t,lc=min(labels,key=lambda l:math.dist(l[1],(c[0],c[1]+25)))
    out.append(dict(model=m,tag=t,pt=[round(c[0]-R.x0,1),round(c[1]-R.y0,1)]))
print(len(out),len(set(o['tag'] for o in out)))
json.dump(out,open('spots.json','w'),indent=1)
