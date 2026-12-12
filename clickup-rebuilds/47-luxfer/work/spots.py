import pymupdf, json, math
KIND={(0.8,0.0,0.99):"FISH",(0.9,0.0,0.24):"DOME",(0.98,0.69,0.25):"MULTI"}
p=pymupdf.open("originals/layout.pdf")[0]
img=[i for i in p.get_image_info() if i["width"]>1000][0]
a,b,c,d,e,f=img["transform"]; W,H=img["width"],img["height"]
toimg=lambda x,y:((x-e)/a*W,(y-f)/d*H)
icons,cones=[],[]
for dr in p.get_drawings():
    r=dr["rect"]; fill=dr.get("fill")
    if not fill or r.x0>1440: continue
    col=tuple(round(v,2) for v in fill); op=dr.get("fill_opacity") or 1
    if op>=0.99 and col in KIND and r.width<40: icons.append(((r.x0+r.x1)/2,(r.y0+r.y1)/2,KIND[col]))
    elif op<0.99 and r.width>8: cones.append((r,col))
tags=[]
for blk in p.get_text("dict")["blocks"]:
    for l in blk.get("lines",[]):
        t=" ".join(s["text"] for s in l["spans"]).strip()
        if t[:4] in ("FCAM","MCAM"): tags.append((t,(l["bbox"][0]+l["bbox"][2])/2,(l["bbox"][1]+l["bbox"][3])/2))
rows=[]
for (x,y,kind) in icons:
    tag=min(tags,key=lambda t:(t[1]-x)**2+(t[2]-y)**2)
    hd=[]
    for r,col in cones:
        if r.x0-4<=x<=r.x1+4 and r.y0-4<=y<=r.y1+4:
            dx,dy=(r.x0+r.x1)/2-x,(r.y0+r.y1)/2-y
            if math.hypot(dx,dy)>2: hd.append(round(math.degrees(math.atan2(dx,-dy))%360))
    px,py=toimg(x,y)
    rows.append({"tag":tag[0],"kind":kind,"px":[round(px),round(py)],"heads":sorted(hd),"td":round(math.hypot(tag[1]-x,tag[2]-y))})
rows.sort(key=lambda r:r["tag"])
for r in rows: print(r)
json.dump({"img":[W,H],"cams":rows},open("work/spots.json","w"),indent=1)
