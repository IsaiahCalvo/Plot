import pymupdf, json, math, sys
OPAQUE = {(0.35,0.77,0.87):"CM42",(0.97,0.76,0.04):"CD43",(0.95,0.39,0.07):"MULTI"}
out = {}
for name in ["floor1","floor2","exterior","courtroom"]:
    p = pymupdf.open(f"originals/{name}.pdf")[0]
    img = [i for i in p.get_image_info(xrefs=True) if i["width"] > 1000][0]
    a,b,c,d,e,f = img["transform"]; W,H = img["width"], img["height"]
    def toimg(x,y):
        return ((y-f)/b*W, (e-x)/(-c)*H)
    icons, cones = [], []
    for dr in p.get_drawings():
        r = dr["rect"]; fill = dr.get("fill")
        if not fill or r.x0 > 1440: continue
        col = tuple(round(v,2) for v in fill)
        if col not in OPAQUE and col not in [(0.29,0.29,0.29),(0.1,0.42,0.84),(0.26,0.68,0.28)]: continue
        op = dr.get("fill_opacity") or 1
        if op >= 0.99 and r.width < 50: icons.append(((r.x0+r.x1)/2,(r.y0+r.y1)/2, OPAQUE[col]))
        elif op < 0.99: cones.append(r)
    tags = []
    for blk in p.get_text("dict")["blocks"]:
        for l in blk.get("lines",[]):
            t = " ".join(s["text"] for s in l["spans"]).strip()
            if t.startswith(("FCAM","MCAM")): tags.append((t, (l["bbox"][0]+l["bbox"][2])/2, (l["bbox"][1]+l["bbox"][3])/2))
    rows = []
    for (x,y,kind) in icons:
        tag = min(tags, key=lambda t: (t[1]-x)**2+(t[2]-y)**2)[0]
        near = [r for r in cones if r.x0-5 <= x <= r.x1+5 and r.y0-5 <= y <= r.y1+5]
        deg = None
        if near and kind != "MULTI":
            r = max(near, key=lambda r: r.width*r.height)
            dx, dy = (r.x0+r.x1)/2 - x, (r.y0+r.y1)/2 - y
            ix, iy = dy, -dx   # page direction -> image direction
            deg = round(math.degrees(math.atan2(ix, -iy)) % 360)
        px, py = toimg(x,y)
        rows.append({"tag":tag,"kind":kind,"px":[round(px),round(py)],"deg":deg})
    out[name] = {"img":[W,H],"cams":sorted(rows,key=lambda r:r["tag"])}
    for r in out[name]["cams"]: print(name, r)
json.dump(out, open("work/cams.json","w"), indent=1)
