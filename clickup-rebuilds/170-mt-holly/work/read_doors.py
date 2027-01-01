# Read EDC's Mt Holly design (3 pages, one school each): every Rdr-n label, the hardware squares beside it.
# Writes doors.json: page, label, label spot, reader square, hardware (strike, exit, maglock), mark box.
# usage: python3 -I read_doors.py design.pdf out.json
import json, math, re, sys, pymupdf
COL = {(1.0, 0.0, 1.0): 'reader', (1.0, 0.4, 0.0): 'strike', (1.0, 1.0, 0.0): 'exit', (0.0, 0.69, 0.18): 'maglock',
       (0.2, 0.8, 0.8): 'contact'}
LEGEND_X = 1950      # legend squares and words sit right of this (the page 2 garage inset is left: kept)
d = pymupdf.open(sys.argv[1]); out = []
for p in d:
    sq = {}
    for dr in p.get_drawings():
        f = dr.get('fill')
        if not f: continue
        k = COL.get(tuple(round(x, 2) for x in f))
        if not k: continue
        r = dr['rect']
        if r.x0 > LEGEND_X or r.y0 < 200: continue            # top-right legend
        if p.number == 2 and r.y0 > 1450: continue            # page 3 second legend under the plan
        sq[(k, round(r.x0), round(r.y0))] = r                  # every mark is drawn twice: keep one
    sq = [(k, r) for (k, _, _), r in sq.items()]
    labels = {}
    for w in p.get_text('words'):
        if re.fullmatch(r'Rdr-\d+', w[4]):
            labels[(w[4], round(w[0]), round(w[1]))] = pymupdf.Rect(w[:4])
    readers = [r for k, r in sq if k == 'reader']
    used = set()
    for (lab, _, _), lr in sorted(labels.items(), key=lambda t: (int(t[0][0][4:]), t[0][1])):
        c = (lr.x0 + lr.x1) / 2, (lr.y0 + lr.y1) / 2
        free = [r for r in readers if id(r) not in used]
        rd = min(free, key=lambda r: math.dist(c, ((r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2)))
        used.add(id(rd))
        hw, box = [], pymupdf.Rect(rd)
        for k, r in sq:
            if k != 'reader' and (r & (rd + (-2, -2, 2, 2))).get_area() > 0:
                hw.append(k); box |= r
        out.append(dict(page=p.number + 1, label=lab, labelAt=[round(c[0], 1), round(c[1], 1)],
                        reader=[round(v, 1) for v in rd], hardware=hw, box=[round(v, 1) for v in box],
                        dist=round(math.dist(c, ((rd.x0 + rd.x1) / 2, (rd.y0 + rd.y1) / 2)), 1)))
    left = [r for r in readers if id(r) not in used]
    print('page', p.number + 1, 'labels', len(labels), 'readers', len(readers), 'unmatched readers', [tuple(round(v) for v in r) for r in left])
json.dump(out, open(sys.argv[2], 'w'), indent=1)
for o in out: print(o['page'], o['label'], o['hardware'], o['labelAt'], o['reader'][:2], o['dist'])
