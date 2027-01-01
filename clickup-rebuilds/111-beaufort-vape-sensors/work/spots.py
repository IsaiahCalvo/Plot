# Sensor and IDF spots per school from the Verkada design PDF: red target circles, green IDF boxes, ES-/IDF labels.
import pymupdf as fitz, json, re, math
d=fitz.open('../originals/design-verkada.pdf'); out=[]
for i,p in enumerate(d):
    imgs=[k for k in p.get_image_info(xrefs=True) if k['bbox'][2]-k['bbox'][0]>600]
    R=fitz.Rect(imgs[0]['bbox']); xref=imgs[0]['xref']; tr=imgs[0]['transform']
    reds=[];greens=[]
    for dr in p.get_drawings():
        f=dr.get('fill'); r=dr['rect']
        if not f or not R.contains(r): continue
        f=tuple(round(v,2) for v in f)
        if f[0]>0.7 and f[1]<0.2 and f[2]<0.2 and r.width>6: reds.append(((r.x0+r.x1)/2,(r.y0+r.y1)/2,r.width))
        if f[1]>0.6 and f[0]<0.4 and f[2]<0.4 and r.width>8: greens.append(((r.x0+r.x1)/2,(r.y0+r.y1)/2))
    # one centre per target: keep the largest red disc per cluster
    reds.sort(key=lambda t:-t[2]); cen=[]
    for x,y,w in reds:
        if all(math.dist((x,y),c)>8 for c in cen): cen.append((x,y))
    gc=[]
    for x,y in greens:
        if all(math.dist((x,y),c)>8 for c in gc): gc.append((x,y))
    words=p.get_text('words')
    es=[(w[4],((w[0]+w[2])/2,(w[1]+w[3])/2)) for w in words if re.match(r'^ES-[A-Z]+-\d+$',w[4])]
    idf=[(w[4],((w[0]+w[2])/2,(w[1]+w[3])/2)) for w in words if re.match(r'^[A-Z]+-(IDF|MDF)-?\w*$',w[4])]
    title=[l for l in p.get_text().split('\n') if 'School' in l][:1]
    out.append(dict(page=i,title=title,R=[R.x0,R.y0,R.x1,R.y1],xref=xref,flip=tr[3]<0,targets=cen,idfs=gc,es=es,idfLabels=idf))
    print(i,title,len(cen),len(gc),len(es),len(idf),[t for t,_ in idf])
json.dump(out,open('spots-raw.json','w'),indent=1)
