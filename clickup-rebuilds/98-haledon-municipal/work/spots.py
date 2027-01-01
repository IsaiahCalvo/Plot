# Door icons (red new, blue existing), intercoms (black 16 pt) and IDF boxes per page; tag -> nearest icon cluster.
import pymupdf as fitz, json, math, re
d=fitz.open('../originals/design.pdf'); R=fitz.Rect(407.59,197.48,2022.65,1242.52)
out={}
for i in range(3):
    p=d[i]; rects=[]
    for dr in p.get_drawings():
        r=dr['rect']; col=tuple(round(v,2) for v in (dr.get('color') or ())); f=tuple(round(v,2) for v in (dr.get('fill') or ()))
        if not R.contains(r): continue
        if round(r.width)==16 and round(r.height)==16:
            kind={(0.93,0.0,0.0):'new',(0.0,0.69,0.94):'existing',(0.0,0.0,0.0):'black'}.get(col)
            if kind: rects.append((kind,r))
        elif round(r.width)==35 and f==(0.12,0.93,0.28): rects.append(('idf',r))
    # cluster: same kind and overlapping/touching
    cl=[]
    for k,r in rects:
        for c in cl:
            if c['kind']==k and (c['r']+(-2,-2,2,2)).intersects(r): c['r']|=r; c['n']+=1; break
        else: cl.append(dict(kind=k,r=fitz.Rect(r),n=1))
    icons=[dict(kind=c['kind'],n=c['n'],c=[round((c['r'].x0+c['r'].x1)/2,1),round((c['r'].y0+c['r'].y1)/2,1)],w=round(c['r'].width)) for c in cl]
    tags=[]
    for w in p.get_text('words',clip=R):
        if re.fullmatch(r'D-\d-\d\d',w[4]): tags.append((w[4],((w[0]+w[2])/2,(w[1]+w[3])/2)))
    out[i]=dict(icons=icons,tags=[[t,[round(a,1) for a in c]] for t,c in tags])
    print(i,len(icons),[ (x['kind'],x['n'],x['w']) for x in icons][:60]); print(len(tags))
json.dump(out,open('marks.json','w'),indent=1)
