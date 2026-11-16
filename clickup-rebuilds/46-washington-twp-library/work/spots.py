import pymupdf, json, math
KIND={(0.35,0.77,0.87):"CM42",(0.97,0.76,0.04):"CD43-E",(0.9,0.0,0.24):"CD53-E",
      (0.0,0.65,0.31):"door",(0.91,0.43,0.2):"ids",(0.4,0.86,0.38):"x1",(0.95,0.39,0.07):"x2"}
out={}
for name in ["cameras","ac-alarms"]:
    p=pymupdf.open(f"originals/{name}.pdf")[0]
    img=[i for i in p.get_image_info() if i["width"]>1000][0]
    a,b,c,d,e,f=img["transform"]; W,H=img["width"],img["height"]
    toimg=lambda x,y:((x-e)/a*W,(y-f)/d*H)
    icons,cones=[],[]
    for dr in p.get_drawings():
        r=dr["rect"]; fill=dr.get("fill")
        if not fill or r.x0>1440: continue
        col=tuple(round(v,2) for v in fill)
        if col not in KIND: continue
        op=dr.get("fill_opacity") or 1
        if op>=0.99: icons.append(((r.x0+r.x1)/2,(r.y0+r.y1)/2,KIND[col],round(r.width,1)))
        else: cones.append(r)
    tags=[]
    for blk in p.get_text("dict")["blocks"]:
        for l in blk.get("lines",[]):
            t=" ".join(s["text"] for s in l["spans"]).strip()
            if t[:4] in ("FCAM","1DR-","IDP-","PB-0","IDKP") and l["bbox"][0]<1440:
                tags.append((t,(l["bbox"][0]+l["bbox"][2])/2,(l["bbox"][1]+l["bbox"][3])/2))
    rows=[]
    for (x,y,kind,w) in icons:
        tag=min(tags,key=lambda t:(t[1]-x)**2+(t[2]-y)**2)
        near=[r for r in cones if r.x0-5<=x<=r.x1+5 and r.y0-5<=y<=r.y1+5]
        deg=None
        if near:
            r=max(near,key=lambda r:r.width*r.height)
            dx,dy=(r.x0+r.x1)/2-x,(r.y0+r.y1)/2-y
            deg=round(math.degrees(math.atan2(dx,-dy))%360)
        px,py=toimg(x,y)
        rows.append({"tag":tag[0],"kind":kind,"w":w,"px":[round(px),round(py)],"deg":deg,"tagdist":round(math.hypot(tag[1]-x,tag[2]-y))})
    out[name]={"img":[W,H],"items":sorted(rows,key=lambda r:r["tag"])}
    for r in out[name]["items"]: print(name,r)
    for t in tags: 
        if t[0] not in [r["tag"] for r in rows]: print("unmatched tag",t)
json.dump(out,open("work/spots.json","w"),indent=1)
