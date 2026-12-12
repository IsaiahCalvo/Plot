# Per page: plan picture only (tile strips kept, EDC vectors/text redacted), cropped to the plan frame at 2x; and the
# reader / push button / IDF spots with the tag each belongs to (leader line, else nearest tag box).
import pymupdf as fitz, json, math, re
d=fitz.open('../originals/design.pdf')
out={}
for i,p in enumerate(d):
    imgs=[k['bbox'] for k in p.get_image_info() if k['bbox'][2]-k['bbox'][0]>200]
    R=fitz.Rect(min(b[0] for b in imgs),min(b[1] for b in imgs),max(b[2] for b in imgs),max(b[3] for b in imgs))
    words=p.get_text('words'); dr=p.get_drawings()
    boxes=[]
    for g in dr:
        r=g['rect']
        if g.get('fill')==(1.0,1.0,1.0) and 24<r.width<30 and 8<r.height<11:
            t=' '.join(w[4] for w in words if r.contains(fitz.Rect(w[:4]).irect.tl+(1,1)) or fitz.Rect(w[:4]).intersects(r) and fitz.Rect(w[:4]).width<r.width+2).strip(':')
            boxes.append((r,t))
    def kind(g):
        r=g['rect']; f=g.get('fill')
        if f==(1.0,1.0,1.0) and 6<r.width<8 and 6<r.height<8: return 'reader'
        if f==(1.0,1.0,1.0) and 9<r.width<11 and 9<r.height<11 and R.contains(r): return 'button'
        if f and abs(f[1]-0.925)<0.01 and 11<r.width<13 and R.contains(r): return 'idf'
    lines=[g for g in dr if g.get('color')==(0.0,0.0,0.0) and ''.join(it[0] for it in g['items'])=='l' and max(g['rect'].width,g['rect'].height)>8]
    spots=[]
    for g in dr:
        k=kind(g)
        if not k: continue
        r=g['rect']; c=((r.x0+r.x1)/2,(r.y0+r.y1)/2); tag=None
        if k!='idf':
            for L in lines:
                a,b=L['items'][0][1],L['items'][0][2]
                for e,o in ((a,b),(b,a)):
                    if fitz.Rect(r).include_point(r.tl)+(-3,-3,3,3) and (r+(-3,-3,3,3)).contains(e):
                        bb=[t for bx,t in boxes if (bx+(-3,-3,3,3)).contains(o)]
                        if bb: tag=bb[0]
            if not tag: tag=min(boxes,key=lambda bt:math.dist(c,((bt[0].x0+bt[0].x1)/2,(bt[0].y0+bt[0].y1)/2)))[1]
        spots.append(dict(kind=k,pt=[round(c[0]-R.x0,1),round(c[1]-R.y0,1)],tag=tag))
    # clean page: redact everything but the pictures
    p.add_redact_annot(p.rect); p.apply_redactions(images=fitz.PDF_REDACT_IMAGE_NONE,graphics=fitz.PDF_REDACT_LINE_ART_REMOVE_IF_TOUCHED,text=fitz.PDF_REDACT_TEXT_REMOVE)
    p.get_pixmap(dpi=288,clip=R).save(f'clean{i}.png')
    out[i]=dict(w=R.width,h=R.height,spots=spots)
    from collections import Counter
    print(i,[round(v) for v in R],Counter(s['kind'] for s in spots),sorted(Counter(s['tag'] for s in spots if s['kind']=='reader').items()))
json.dump(out,open('spots.json','w'),indent=1)
