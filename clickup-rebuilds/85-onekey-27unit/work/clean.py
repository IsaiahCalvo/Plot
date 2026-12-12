import pymupdf as fitz, json
d=fitz.open('../originals/camera-locations.pdf')
marks=[]
for i,p in enumerate(d):
    M=p.rotation_matrix
    for a in list(p.annots()):
        t=a.type[1]; r=a.rect
        st=tuple(round(x,2) for x in (a.colors.get('stroke') or []))
        rec=dict(page=i,type=t,stroke=st)
        if t=='Line':
            v=[fitz.Point(*q)*M for q in a.vertices]; rec['tail']=[v[0].x,v[0].y]; rec['head']=[v[1].x,v[1].y]; rec['raw']=[r.x0,r.y0]
        else:
            c=fitz.Point((r.x0+r.x1)/2,(r.y0+r.y1)/2)*M; rec['at']=[c.x,c.y]; rec['raw']=[r.x0,r.y0,r.x1,r.y1]
        rec['content']=a.info.get('content') or ''
        marks.append(rec)
        p.delete_annot(a)
json.dump(marks,open('marks.json','w'),indent=0)
d.save('clean.pdf',garbage=3,deflate=True)
n=fitz.open('clean.pdf')
for i in range(len(n)): n[i].get_pixmap(dpi=18).save(f'c{i}.png')
print(len(marks))
