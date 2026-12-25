# MS/HS devices -> plot device add --from rows. Sheet by region; spot = plan box + page pt * pointIn.
import json, re, sys, math
W = '/mnt/project-files/clickup-rebuilds/20-south-amboy/work/'
dev = json.load(open(W + 'ms-devices.json'))
ocr = json.load(open(sys.argv[1]))['items'] + json.load(open(sys.argv[2]))['items']
PT = 0.1875; PI = 0.015152
BOX = {'B01': (-10.426, 2.364), 'B02': (5.909, -14.327), 'B03': (-11.847, -13.119)}
def sheet_of(x, y):
    if y < 5900: return 'B01'
    return 'B02' if x < 7000 else 'B03'
words = {'Gym', 'Library', 'Auditorium', 'Cafeteria', 'Kitchen', 'Stage', 'Music', 'Art', 'Vocal', 'Nurse', 'Mech.', 'Staff', 'Admin.', 'Conf.', 'Comp.', 'Prep', 'Dishwash', 'Fac.'}
rooms = []; doors = []
for i in ocr:
    t = i['t'].strip(); cx = (i['x0'] + i['x1']) / 2; cy = (i['y0'] + i['y1']) / 2; h = i['y1'] - i['y0']
    if re.fullmatch(r'\d{3}', t) and h > 120: rooms.append(('Room ' + t, cx, cy))
    elif t in words and h > 120: rooms.append((t.rstrip('.').replace('Admin', 'Admin Office').replace('Comp', 'Computer Room').replace('Mech', 'Mechanical').replace('Conf', 'Conference').replace('Fac', 'Faculty').replace('Prep', 'Prep Room'), cx, cy))
    elif re.fullmatch(r'\d{1,2}', t) and 110 < h < 260 and 13 <= int(t) <= 30: doors.append((int(t), cx, cy))
def nearest(lst, x, y, lim):
    best = None
    for n, cx, cy in lst:
        d = math.hypot(cx - x, cy - y)
        if d < lim and (best is None or d < best[0]): best = (d, n)
    return best[1] if best else None
block = {'NDEB': ('CR', 'C3'), 'AD400': ('CR', 'C4'), '1DR': ('CR', 'A1'), 'GWE': ('GWE', 'M10'), 'WHUB': ('PIM', 'M11'), 'DPRP': ('DPM', 'I7'), 'NODE': ('ACP', None), 'SVR': ('SVR', None)}
rows = []
def key(v):
    t = v['tag']; n = int(t.split('-')[1]) if t else 999
    return (sheet_of(v['x'], v['y']), list(block).index(v['kind']), n, v['y'], v['x'])
for v in sorted(dev, key=key):
    sh = sheet_of(v['x'], v['y']); bx, by = BOX[sh]
    b, typ = block[v['kind']]
    r = {'block': b, 'sheet': sh, 'at': f"{bx + v['x'] * PT * PI:.3f},{by + v['y'] * PT * PI:.3f}"}
    if typ: r['typical'] = typ
    if v['kind'] in ('DPRP', '1DR'):
        dn = nearest(doors, v['x'], v['y'], 600)
        loc = nearest(rooms, v['x'], v['y'], 900)
        r['location'] = f'Exterior Door {dn}' if dn else (loc or '')
        if dn: r['door'] = f'Exterior Door {dn}'
    elif v['kind'] in ('NODE', 'SVR'):
        r['location'] = 'MDF (Computer Room 256)'
    else:
        loc = nearest(rooms, v['x'], v['y'], 900)
        if loc: r['location'] = loc
    if v['kind'] == '1DR': r['model'] = 'MC-MTB15'
    if v.get('tag'): r['oldTag'] = v['tag']
    rows.append(r)
json.dump(rows, open(W + 'ms-rows.json', 'w'), indent=0)
import collections
print(collections.Counter((r['sheet'], r['block']) for r in rows)); print(sum(1 for r in rows if not r.get('location')), 'without location')
