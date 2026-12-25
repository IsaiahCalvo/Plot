# Merge OCR passes into one list of Survey labels: tag (line 1) + type (line 2) with full-res pixel spots.
import json, re, sys
items = []
for f in sys.argv[1:-1]:
    items += json.load(open(f))['items']
fix = {'FLOK': 'ELOK', 'OK': 'ELOK', 'DK': 'ELOK', 'RCV': 'WRCV'}
tags = {}
for i in items:
    t = i['t'].replace(' ', '').replace('O', '0') if False else i['t'].replace(' ', '')
    for m in re.finditer(r'(ELOK|WRCV|DPRP|1DR|NODE|SVR|ACSCTL|FLOK|RCV|OK|DK)-?(\d{3})', t):
        p = fix.get(m.group(1), m.group(1)); k = f'{p}-{m.group(2)}'
        w = i['x1'] - i['x0']; frac0 = m.start() / max(1, len(t)); frac1 = m.end() / max(1, len(t))
        cx = i['x0'] + w * (frac0 + frac1) / 2; cy = (i['y0'] + i['y1']) / 2
        good = m.start() == 0 and m.group(1) == p
        tags.setdefault(k, []).append((good, i['s'], cx, cy, i['y1']))
out = {}
for k, v in tags.items():
    v.sort(key=lambda r: (not r[0], -r[1]))
    g, s, cx, cy, y1 = v[0]
    # second line: nearest text just below the tag
    typ = None; best = 1e9
    for i in items:
        icx = (i['x0'] + i['x1']) / 2; icy = (i['y0'] + i['y1']) / 2
        if 0 < icy - cy < 90 and abs(icx - cx) < 120 and not re.search(r'(ELOK|WRCV|DPRP)-?\d', i['t']):
            d = abs(icx - cx) + abs(icy - cy - 50)
            if d < best: best, typ = d, i['t']
    out[k] = {'cx': round(cx), 'cy': round(cy), 'type': typ, 'n': len(v)}
json.dump(out, open(sys.argv[-1], 'w'), indent=0)
import collections
print(collections.Counter(k.split('-')[0] for k in out))
for p in ['ELOK', 'WRCV', 'DPRP', '1DR', 'NODE', 'ACSCTL']:
    have = sorted(int(k.split('-')[1]) for k in out if k.startswith(p + '-'))
    if have: print(p, 'missing', [n for n in range(1, max(have) + 1) if n not in have], 'max', max(have))
print(collections.Counter((k.split('-')[0], (v['type'] or '')[:8]) for k, v in out.items()))
