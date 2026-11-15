import pymupdf, sys, json
f = sys.argv[1]
d = pymupdf.open(f); p = d[0]
infos = p.get_image_info(xrefs=True)
for i in infos:
    print("IMG", i["xref"], i["width"], i["height"], [round(v,1) for v in i["bbox"]], [round(v,3) for v in i["transform"]])
for b in p.get_text("dict")["blocks"]:
    for l in b.get("lines", []):
        t = " ".join(s["text"] for s in l["spans"]).strip()
        if t: print("TXT", [round(v,1) for v in l["bbox"]], l["dir"], t)
