# Plot rows for one option of the Hoboken Jackson St job, from doors.json (doors.py), cameras.json (cones.py)
# and `plot sheet list` (each Sheet's plan box).
# usage: python3 -I spots.py <work dir> A|B   -> <work dir>/rows-<opt>.json, hubs-<opt>.json, cams.json
# A spot on plan page N (points from the top left) is at box.x + x * pointIn on its Sheet.
import json, math, sys
W, OPT = sys.argv[1], sys.argv[2]
sheets = json.load(open(f'{W}/sheets.json'))['result']
plan = {s['sheet']: s['plan'] for s in sheets if s.get('plan')}
SHEET = {1: 'B01', 2: 'B02'}

def at(page, x, y):
    p = plan[SHEET[page]]; b = p['box']; k = p['pointIn']
    return f"{b['x'] + x * k:.3f},{b['y'] + y * k:.3f}"

doors = json.load(open(f'{W}/doors.json'))
fix = lambda s: s.replace('Mdf', 'MDF')
# Wired doors in a walk round the building from the main entry; wireless doors by door number.
WIRED = ["EX1", "000A", "EX2", "EX3", "EX4", "124A", "EX5", "201A"]
wired = sorted([d for d in doors if d['kind'] == 'wired'], key=lambda d: WIRED.index(d['door']))
wireless = sorted([d for d in doors if d['kind'] == 'wireless'], key=lambda d: d['door'])
rows = []
for d in wired:
    # AD34 mullion reader, GRI 4460A contact, composite cable; the GC furnishes and electrifies the lock (calc note).
    rows.append(dict(block='CR', sheet=SHEET[d['page']], at=at(d['page'], *d['pt']), door=d['door'], location=fix(d['room']),
                     hardware='By others (GC electrifies the door)', typical='library:A8', cable='L'))
LOCK = {'A': 'library:C4', 'B': 'library:C3'}[OPT]
# The lock each calc buys: A10.11 calls these classroom mortise locks (CL), so the AL54 is the mortise with a small
# format core; Schlage's is the LEBMS EDC priced (calc: a placeholder until the hardware schedule is out).
MODEL = {'A': 'AL54-MS-SC-01-26-HW', 'B': 'LEBMS-GRW-P6-06-626-A-RH-10-136-1 3/4"-S123'}[OPT]
for d in wireless:
    rows.append(dict(block='D', sheet=SHEET[d['page']], at=at(d['page'], *d['pt']), door=d['door'], location=fix(d['room']),
                     typical=LOCK, lockModel=MODEL))
json.dump(rows, open(f'{W}/rows-{OPT}.json', 'w'), indent=1)

# Hubs: the calcs' counts (3 WH32, 8 ACCX-HUB-GWE), each at the middle of its group of wireless doors.
# Groups by k-means on the door spots (plan points), seeded from the doors farthest apart.
N = {'A': 3, 'B': 8}[OPT]
pts = [tuple(d['pt']) for d in wireless if d['page'] == 1]
cent = [pts[0]]
while len(cent) < N:
    cent.append(max(pts, key=lambda p: min(math.dist(p, c) for c in cent)))
for _ in range(50):
    groups = [[] for _ in cent]
    for p in pts: groups[min(range(len(cent)), key=lambda i: math.dist(p, cent[i]))].append(p)
    cent = [(sum(x for x, _ in g) / len(g), sum(y for _, y in g) / len(g)) if g else c for g, c in zip(groups, cent)]
# A hub on a door's own spot moves 3 ft (27 pt at 1/8") up the plan, off the door symbol.
near = lambda c: min(math.dist(c, p) for p in pts) < 15
spots = [(x, y - 27) if near((x, y)) else (x, y) for x, y in cent]
hubs = [dict(block='GW', sheet='B01', at=at(1, x, y), typical={'A': 'library:M16', 'B': 'library:M17'}[OPT],
             location='Ceiling near the wireless doors it serves') for x, y in sorted(spots, key=lambda c: (c[1], c[0]))]
json.dump(hubs, open(f'{W}/hubs-{OPT}.json', 'w'), indent=1)
print(OPT, len(rows), 'doors;', N, 'hubs, doors per hub', sorted(len(g) for g in groups),
      'farthest door from its hub ft', round(max(min(math.dist(p, c) for c in cent) for p in pts) * 8 / 72))

cams = json.load(open(f'{W}/cameras.json'))
TYPC = {'CD53': 'library:N21', 'CD53-E': 'library:N25'}
SKU = {'CD53': 'CD53-256-HW', 'CD53-E': 'CD53-256E-HW'}   # the camera calc's storage SKUs
crow = [dict(block=c['model'], sheet=SHEET[c['page']], at=at(c['page'], *c['pt']), oldTag=c['id'], typical=TYPC[c['model']], model=SKU[c['model']],
             _heading=c['heading']) for c in cams]
json.dump(crow, open(f'{W}/cams.json', 'w'), indent=1)
