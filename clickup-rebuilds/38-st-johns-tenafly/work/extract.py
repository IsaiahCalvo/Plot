"""Device spots on the EDC Verkada design, carried into each plan picture's pixels."""
import json, math, re, sys
import pymupdf as f
d = f.open('/mnt/project-files/clickup-rebuilds/38-st-johns-tenafly/originals/verkada-design.pdf')
IMG = {0: 8, 1: 57, 2: 85}
out = {}
for pn, xref in IMG.items():
    p = d[pn]
    ib = p.get_image_bbox([i for i in p.get_images(full=True) if i[0] == xref][0])
    pm = f.Pixmap(d, xref); W, H = pm.width, pm.height
    frame = f.Rect(220 * 1.44, 130 * 1.44, 1470 * 1.44, 865 * 1.44)  # the plan frame (approx, page points)
    dr = p.get_drawings()
    circles = [x for x in dr if x.get('fill') and set(i[0] for i in x['items']) == {'c'} and 13 < x['rect'].width < 19 and frame.contains(x['rect'])]
    tris = [x for x in dr if x.get('fill') and set(i[0] for i in x['items']) == {'l'} and 18 < max(x['rect'].width, x['rect'].height) < 45 and frame.contains(x['rect'])]
    squares = [x for x in dr if set(i[0] for i in x['items']) == {'re'} and 10 < x['rect'].width < 20 and abs(x['rect'].width - x['rect'].height) < 2 and frame.contains(x['rect'])]
    words = [w for w in p.get_text('words') if re.fullmatch(r'(C|D|IC|PB)-[A-Z0-9]+-\d\d', w[4]) and frame.contains(f.Rect(w[:4]))]
    used = set()
    res = []
    for w in words:
        tag = w[4]; lc = ((w[0] + w[2]) / 2, (w[1] + w[3]) / 2)
        pool = circles if tag.startswith('C-') else squares
        best = None
        for i, x in enumerate(pool):
            if (tag[0], i) in used: continue
            c = x['rect'].tl + (x['rect'].br - x['rect'].tl) * 0.5
            dd = math.hypot(c.x - lc[0], c.y - lc[1])
            if best is None or dd < best[0]: best = (dd, i, c, x)
        if not best: print('no symbol for', tag); continue
        used.add((tag[0], best[1])); c = best[2]
        item = {'tag': tag, 'pt': [round(c.x, 1), round(c.y, 1)], 'dist': round(best[0], 1)}
        if tag.startswith('C-'):
            item['outdoor'] = best[3]['fill'][2] < 0.2 and best[3]['fill'][1] > 0.9
            t = min(tris, key=lambda x: math.hypot((x['rect'].x0 + x['rect'].x1) / 2 - c.x, (x['rect'].y0 + x['rect'].y1) / 2 - c.y))
            tc = ((t['rect'].x0 + t['rect'].x1) / 2, (t['rect'].y0 + t['rect'].y1) / 2)
            item['deg'] = round((math.degrees(math.atan2(tc[0] - c.x, -(tc[1] - c.y)))) % 360)
        item['px'] = [round((c.x - ib.x0) / ib.width * W, 1), round((c.y - ib.y0) / ib.height * H, 1)]
        res.append(item)
    out[pn + 1] = {'img': [W, H], 'devices': sorted(res, key=lambda r: r['tag'])}
json.dump(out, open(sys.argv[1], 'w'), indent=1)
for k, v in out.items():
    print(k, len(v['devices']), [(r['tag'], r['dist'], r.get('deg'), r.get('outdoor')) for r in v['devices']])
