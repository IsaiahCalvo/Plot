import fitz, json, math
out={}
for f in ['church','mercy']:
    p=fitz.open(f'../originals/{f}-layout.pdf')[0]
    icons=[];cones=[]
    for dr in p.get_drawings():
        r=dr['rect']; fill=dr.get('fill'); op=dr.get('fill_opacity') or 1
        if not fill or r.x0>1180 or r.x0<260: continue
        if max(fill)-min(fill)<0.25 and not (abs(fill[0]-0.3)<0.08 and abs(fill[1]-0.3)<0.08): 
            if not (fill[0]<0.35 and fill[1]<0.35 and fill[2]<0.35 and r.width>18): continue
        if op>=0.99 and 15<=r.width<=38 and abs(r.width-r.height)<3: icons.append(((r.x0+r.x1)/2,(r.y0+r.y1)/2,tuple(round(v,2) for v in fill),r.width))
        elif op<0.99 and r.width>25:
            pts=[q for it in dr['items'] for q in it[1:] if isinstance(q,fitz.Point)]
            cones.append((r,pts))
    tags=[]
    lines=[]
    for b in p.get_text('dict')['blocks']:
        for l in b.get('lines',[]):
            t=' '.join(s['text'] for s in l['spans']).strip()
            lines.append((t,l['bbox']))
    for i,(t,bb) in enumerate(lines):
        if t[:4] in ('FCAM','MCAM','ICEP','ICMS') and bb[0]<1180:
            model=lines[i+1][0] if i+1<len(lines) else ''
            tags.append((t,model,(bb[0]+bb[2])/2,(bb[1]+bb[3])/2))
    rows=[]
    for t,model,tx,ty in tags:
        ic=min(icons,key=lambda c:(c[0]-tx)**2+(c[1]-ty+0.8*c[3])**2)
        x,y,col,w=ic
        near=[(r,c) for r,c in cones if any(abs(q.x-x)<2.5 and abs(q.y-y)<2.5 for q in c)]
        heads=[]
        for r,c in near:
            dx,dy=(r.x0+r.x1)/2-x,(r.y0+r.y1)/2-y
            if math.hypot(dx,dy)<3: continue
            heads.append(round(math.degrees(math.atan2(dx,-dy))%360))
        px=(x-267)/904*p.rect.width*0+(x-267)/(1171-267)*612.9 if f=='church' else (x-267)/(1171-267)*612.4
        py=(y-8)/(1179-8)*(793.2 if f=='church' else 792.6)
        rows.append(dict(tag=t,model=model,col=col,pt=[round(px,1),round(py,1)],heads=sorted(set(heads)),d=round(math.hypot(x-tx,y-ty+0.8*w),1)))
    out[f]=rows
    for r in rows: print(f,r)
json.dump(out,open('spots.json','w'),indent=1)
