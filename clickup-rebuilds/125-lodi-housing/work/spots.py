import fitz,json,re,sys,math
d=fitz.open(sys.argv[1]); out={}
cols={'yellow':'CD63-E','blue':'CD53','orange':'CH63-E','red':'CY63-E'}
def cname(f):
    if not f: return None
    r,g,b=f
    if r>.9 and g>.9 and b<.2: return 'yellow'
    if r>.9 and g<.2 and b<.2: return 'red'
    if r>.8 and .3<g<.7 and b<.3: return 'orange'
    if r<.2 and b>.7: return 'blue'
for i,p in enumerate(d):
    img=[x for x in p.get_images(full=True) if x[2]>600][0]
    rect=p.get_image_rects(img[0])[0]
    syms=[]
    for dr in p.get_drawings():
        c=cname(dr.get('fill'))
        if c and dr['rect'].width<60 and rect.contains(dr['rect']):
            syms.append((c,dr['rect']))
    # merge symbols of same colour that touch
    merged=[]
    for c,r in syms:
        for m in merged:
            if m[0]==c and (m[1]+(-6,-6,6,6)).intersects(r): m[1]|=r; break
        else: merged.append([c,fitz.Rect(r)])
    tags=[(w[4],fitz.Rect(w[:4])) for w in p.get_text('words') if re.fullmatch(r'C-\d+-\d\d',w[4]) and rect.contains(fitz.Rect(w[:4]))]
    res=[]
    used=set()
    for t,r in tags:
        best=min(((math.dist((r.x0+r.x1)/2,(r.y0+r.y1)/2) if False else math.dist(((r.x0+r.x1)/2,(r.y0+r.y1)/2),((m[1].x0+m[1].x1)/2,(m[1].y0+m[1].y1)/2)),k) for k,m in enumerate(merged) if k not in used),default=None)
        if best and best[0]<80:
            k=best[1]; used.add(k); m=merged[k]
            res.append({'tag':t,'model':cols[m[0]],'x':(m[1].x0+m[1].x1)/2,'y':(m[1].y0+m[1].y1)/2,'w':m[1].width})
        else: res.append({'tag':t,'model':None})
    out[i]={'img':img[0],'rect':list(rect),'cams':res,'unused':[(m[0],list(m[1])) for k,m in enumerate(merged) if k not in used]}
json.dump(out,open(sys.argv[2],'w'),indent=1)
for i,v in out.items(): print(i,v['rect'],v['cams'],v['unused'][:6])
