# Design page point -> Sheet Viewport inches, for Black Horse Pike's three plan pictures.
# The pictures are page 7's embedded images (flipped right way up by extract.py); a page point maps to a picture pixel
# by the image's box on the page, then to the Viewport by the Sheet's plan box and pointIn (plot sheet list).
# usage: python3 spots.py <sheet-list.json> <spots.json> <out dir>   -> devices.json, closets.json
import json, sys
sheets = {s['sheet']: s for s in json.load(open(sys.argv[1]))['result']}
spots = json.load(open(sys.argv[2]))['spots']
OUT = sys.argv[3]
IMG = {'B01': (-7.248, 305.37, 1294.25, 1045.26, 1024, 827),     # lower.png on the page: x, y, w, h (pt), px w, h
       'B02': (1246.9, 137.62, 904.24, 723.21, 1024, 819)}       # second.png
def vp(sheet, x, y):
    ix, iy, iw, ih, pw, ph = IMG[sheet]
    px, py = (x - ix) / iw * pw, (y - iy) / ih * ph
    plan = sheets[sheet]['plan']; b = plan['box']; k = plan['pointIn']
    return round(b['x'] + px * k, 3), round(b['y'] + py * k, 3)
def sheet_of(x): return 'B02' if x > 1240 else 'B01'
# Zones from EDC's legend (WP-1 B Corridor, WP-2 C Corridor, WP-3 E Corridor at the MDF, WP-4 D Corridor).
ZONE = {'IDF B Corridor': list(range(1, 16)), 'IDF C Corridor': [16, 17, 18, 19], 'MDF': list(range(20, 30)), 'IDF D Corridor': list(range(30, 41))}
def closet(label):
    n = int(label.split('-')[-1])
    if label == 'PAN-ANT-13': return 'IDF C Corridor'   # in no zone list; nearest head end (WP-2), see gap file
    return next(c for c, ns in ZONE.items() if n in ns)
KIND = {('dome', True): 'M3', ('dome', False): 'M4', ('pan', True): 'M5', ('pan', False): 'M6', ('lp', True): 'M7', ('lp', False): 'M8'}
devs = []
for s in spots:
    sh = sheet_of(s['x']); tap = s['tapd'] < 30
    devs.append(dict(block={'pan': 'PAN', 'lp': 'LPA', 'dome': 'ANT'}[s['kind']], sheet=sh, at=list(vp(sh, s['x'], s['y'])), tag=s['label'],
                     typical=KIND[(s['kind'], tap)], closet=closet(s['label']),
                     description={'dome': 'Ceiling Dome Antenna', 'lp': 'Low Profile Dome Antenna with Reflector', 'pan': 'Wall Panel Antenna'}[s['kind']]))
# Head ends: the small red IDF / MDF boxes EDC drew; riser spots: the "IDF / RA" arrow tips on the second floor.
# The head-end Device sits at EDC's navy WP-n box, which points at its closet.
CL = [('MDF', 'WP-3', 'M1', 683.5, 742.4, 711.5, 785.0), ('IDF B Corridor', 'WP-1', 'M1', 650.3, 1132.9, 594.5, 1168.9),
      ('IDF C Corridor', 'WP-2', 'M2', 328.3, 683.2, 306.5, 801.7), ('IDF D Corridor', 'WP-4', 'M1', 1013.8, 869.5, 1049.0, 916.2)]
RISER = {'IDF B Corridor': (1520, 640), 'IDF D Corridor': (1858, 420)}
closets = []
for name, tag, typ, x, y, wx, wy in CL:
    closets.append(dict(name=name, at=vp('B01', x, y), riser=vp('B02', *RISER[name]) if name in RISER else None))
    devs.append(dict(block='BDA', sheet='B01', at=list(vp('B01', wx, wy)), tag=tag, typical=typ, closet=name,
                     description='WilsonPro Enterprise ' + ('1300 (EDC legend: 1330)' if typ == 'M2' else '4330') + ' Head End'))
order = {'WP': 0, 'DM': 1, 'PAN': 1}
devs.sort(key=lambda d: (order[d['tag'].split('-')[0]], int(d['tag'].split('-')[-1]), d['tag']))
json.dump(devs, open(f'{OUT}/devices.json', 'w'), indent=1); json.dump(closets, open(f'{OUT}/closets.json', 'w'), indent=1)
from collections import Counter
print(len(devs), Counter(d['typical'] for d in devs), Counter(d['closet'] for d in devs))
