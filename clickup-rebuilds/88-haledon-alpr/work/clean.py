# One clean page per site: the aerial picture as placed on the design page, no markers, zones or labels.
import pymupdf as fitz, json, math
d=fitz.open('../originals/design.pdf')
AER={0:13,1:31,2:38,3:46,4:54,5:62}
STREET={0:14,1:30,2:39,3:47,4:55,5:63}
n=fitz.open(); spots={}
for i,x in AER.items():
    p=d[i]
    info=[k for k in p.get_image_info(xrefs=True) if k['xref']==x][0]
    R=fitz.Rect(info['bbox']); print(i,R,[round(v,3) for v in info['transform']])
    q=n.new_page(width=R.width,height=R.height)
    pix=fitz.Pixmap(d,x)
    if pix.alpha: pix=fitz.Pixmap(pix,0)
    if info['transform'][3]<0:  # stored upside down: the design page flips it back on placing
        from PIL import Image, ImageOps; import io
        im=ImageOps.flip(Image.frombytes('RGB',(pix.width,pix.height),pix.samples)); b=io.BytesIO(); im.save(b,'JPEG',quality=90)
        q.insert_image(q.rect,stream=b.getvalue())
    else: q.insert_image(q.rect,pixmap=pix)
    S=p.get_image_rects(STREET[i])[0]
    bodies=[];cones=[]
    for dr in p.get_drawings():
        r=dr['rect']; f=dr.get('fill')
        if not R.contains(r) or S.contains(r) or not f or tuple(round(v,2) for v in f)!=(1.0,1.0,0.0): continue
        k=''.join(it[0] for it in dr['items'])
        if k=='cccc': bodies.append(((r.x0+r.x1)/2,(r.y0+r.y1)/2))
        elif k=='lll':
            pts=[pt for it in dr['items'] for pt in it[1:]]
            cones.append((sum(pt.x for pt in pts)/len(pts),sum(pt.y for pt in pts)/len(pts)))
    bodies=sorted(set((round(a,1),round(b,1)) for a,b in bodies)); cones=sorted(set((round(a,1),round(b,1)) for a,b in cones))
    cams=[]
    for bx,by in bodies:
        cx,cy=min(cones,key=lambda c:math.dist(c,(bx,by)))
        cams.append(dict(pt=[round(bx-R.x0,1),round(by-R.y0,1)],heading=round(math.degrees(math.atan2(cx-bx,-(cy-by))))%360))
    spots[i]=dict(w=R.width,h=R.height,cams=cams)
    print('  ',cams)
n.save('clean.pdf',garbage=3,deflate=True)
json.dump(spots,open('spots.json','w'),indent=1)
for i in range(len(n)): n[i].get_pixmap(dpi=20).save(f'c{i}.png')
