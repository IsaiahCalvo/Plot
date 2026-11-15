import pymupdf, sys
p = pymupdf.open(sys.argv[1])[0]
for dr in p.get_drawings():
    r = dr["rect"]; fill = dr.get("fill")
    if fill and 10 < r.width < 400 and 10 < r.height < 400 and r.x0 < 1440:
        c = tuple(round(v,2) for v in fill)
        if c in [(1,1,1),(0,0,0)]: continue
        print([round(r.x0,1), round(r.y0,1), round(r.x1,1), round(r.y1,1)], c, dr.get("fill_opacity"))
