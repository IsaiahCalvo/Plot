# Turn EDC's marks (doors.json from read_doors.py, closet circles below) into Plot rows on the Sheets' plans.
# usage: python3 -I spots.py doors.json sheets.json outdir   -> outdir/doors-rows.json, acp-rows.json, closets.json
# A spot on design.pdf page N (points from the top left) is at box.x + x * pointIn on its Sheet (every plan
# Sheet shows its PDF page cropped, so the box is the whole page).
import json, math, sys
doors, sheets, out = json.load(open(sys.argv[1])), json.load(open(sys.argv[2]))['result'], sys.argv[3]
plan = {s['sheet']: s['plan'] for s in sheets if s.get('plan')}
def at(sheet, x, y):
    p = plan[sheet]; b = p['box']; k = p['pointIn']
    return f"{b['x'] + x * k:.3f},{b['y'] + y * k:.3f}"
BR, FW, HB = 'John Brainerd School', 'Gertrude C. Folwell Elementary School', 'Holbein Middle School / BOE Offices'
# Closets: EDC's red circles ("Existing Troves Location"), page points. The garage circle is the PSU / Sure-Fi
# remote spot, not a controller closet: its doors land on the Folwell AC62s over the Sure-Fi link.
CLOSETS = [  # name, building, sheet, x, y, controllers
    ('Trove Location', BR, 'B01', 949.5, 1076.0, ['AC62']),
    ('Trove Location 1', FW, 'B02', 1340.5, 747.0, ['AC62']),
    ('Trove Location 2', FW, 'B02', 872.5, 1197.0, ['AC62']),
    ('Trove Location 1', HB, 'B04', 1026.0, 529.0, ['AC42', 'AC42']),
    ('Trove Location 2', HB, 'B04', 1086.5, 875.0, ['AC42', 'AC42']),
    ('Trove Location 3', HB, 'B04', 1050.5, 1110.0, ['AC42', 'AC42']),
]
GARAGE = (270.5, 414.0)
def sheet_of(d):
    if d['page'] == 1: return 'B01', BR
    if d['page'] == 3: return 'B04', HB
    return ('B03' if d['labelAt'][0] < 460 else 'B02'), FW
TYP = {'strike': None, 'exit': 'library:A28', 'maglock': 'library:B5'}
WORDS = {'strike': 'rim strike', 'exit': 'exit device on its own in-rush supply', 'maglock': 'maglock'}
rows, seen = [], {}
for d in doors:
    sheet, bld = sheet_of(d)
    lab = d['label']
    if d['page'] == 1 and lab == 'Rdr-1' and lab in seen.get(1, set()):
        lab = 'Rdr-2'                                   # EDC labels two doors Rdr-1; the right one is the missing Rdr-2
    seen.setdefault(d['page'], set()).add(lab)
    hw = [h for h in d['hardware'] if h != 'contact'][0]
    r = d['reader']; x, y = (r[0] + r[2]) / 2, (r[1] + r[3]) / 2
    loc = f"{lab}, existing Trove door ({WORDS[hw]})"
    if sheet == 'B03': loc = f"{lab}, Equipment Garage (Sure-Fi link, existing PSU)"
    row = dict(block='CR', sheet=sheet, at=at(sheet, x, y), oldTag=f"{lab} (EDC)", location=loc,
               hardware='Existing, reused (owner)', _n=int(lab[4:]), _b=bld, _hw=hw)
    if TYP[hw]: row['typical'] = TYP[hw]
    if sheet == 'B03': row['link'] = 'Sure-Fi'                 # each garage door on its own Sure-Fi Access Pro kit (EDC)
    if sheet == 'B03':   # G1, G2 at Location 1 and G3 at Location 2 (EDC); which garage door is which is assumed
        row['closet'] = ('Trove Location 1' if lab in ('Rdr-1', 'Rdr-2') else 'Trove Location 2') + ', ' + FW
    rows.append(row)
order = {BR: 0, FW: 1, HB: 2}
rows.sort(key=lambda r: (order[r['_b']], r['_n']))
acps, closets = [], []
for name, bld, sheet, x, y, models in CLOSETS:
    closets.append(dict(name=name, building=bld, sheet=sheet, at=at(sheet, x, y)))
    for i, m in enumerate(models):
        acps.append(dict(block='ACP', sheet=sheet, at=at(sheet, x + 24 + 30 * i, y + 24), closet=f'{name}, {bld}', model=m,
                         location=f"{name} (existing Trove closet)", _b=bld))
clean = lambda rs: [{k: v for k, v in r.items() if not k.startswith('_')} for r in rs]
json.dump(clean(rows), open(f'{out}/doors-rows.json', 'w'), indent=1)
json.dump(clean(acps), open(f'{out}/acp-rows.json', 'w'), indent=1)
json.dump(closets, open(f'{out}/closets.json', 'w'), indent=1)
from collections import Counter
print(len(rows), Counter((r['sheet'], r['_hw']) for r in rows), len(acps), len(closets))
print('garage circle on B03 at', at('B03', *GARAGE) if 'B03' in plan else '-')
