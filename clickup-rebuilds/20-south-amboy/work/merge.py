# Labels + icon circles -> one device list (full-res px of the MS/HS layout raster).
import json, collections, sys
ic = json.load(open(sys.argv[1])); L = json.load(open(sys.argv[2]))
dev = []; taken = set()
for i in ic:
    if i.get('tag'): taken.add(i['tag'])
def kind_of(tag, typ, i=None):
    p = tag.split('-')[0] if tag else None
    if i is not None and i['g'] < 50:
        return 'WHUB' if (i['stem'] > 0.3 or p == 'WRCV') else 'AD400'
    if p == 'ELOK': return 'AD400' if typ and typ.startswith('AD4') else 'NDEB'
    if p == 'WRCV': return 'GWE'
    if p in ('DPRP', '1DR', 'NODE', 'SVR'): return p
    if i is not None:
        if i['g'] < 82: return 'GWE'
        if i['g'] < 100: return 'NDEB'
    return None
for i in ic:
    t = i.get('tag'); typ = (L.get(t) or {}).get('type') if t else None
    k = kind_of(t, typ, i)
    if k: dev.append({'kind': k, 'tag': t, 'x': i['x'], 'y': i['y'], 'src': 'icon'})
for t, v in L.items():
    if t in taken: continue
    k = kind_of(t, v.get('type'))
    dev.append({'kind': k, 'tag': t, 'x': v['cx'] - 2, 'y': v['cy'] - 134, 'src': 'label'})
print(collections.Counter(d['kind'] for d in dev))
json.dump(dev, open(sys.argv[3], 'w'), indent=0)
