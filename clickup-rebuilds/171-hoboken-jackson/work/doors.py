# The 29 access control doors off the architect's plan set (A1.11, A1.12) and its door schedule (A10.11).
# No page marks which doors get access control; the two calcs say 8 new exterior doors with AD34 mullion readers
# and 21 interior wireless mortise locks. Reading of the door schedule (A10.11):
#  - 8 reader doors: every exterior door of the Pre-K (EX1 main entry, EX2 Harrison St, EX3 loading dock stair,
#    EX4 Stair A, EX5 to the existing building, 201A Level 2 lobby from the garage) plus the two doors the
#    schedule gives a SECURITY ELEC LOCK (BUZZ IN): 000A (vestibule) and 201A; 124A (Receiving to the dock) makes 8.
#  - 21 wireless doors: every door whose schedule lockset is a classroom / office mortise lock (CL, 20 doors) and
#    the Security office's mortise lockset (100A, LS).
# Each door sits at its door tag on the plan (the tag is a few feet off the door itself).
# usage: python3 -I doors.py plan-set-it-markups.pdf > doors.json
import sys, json, re, pymupdf
WIRED = ["EX1", "000A", "EX2", "EX3", "EX4", "EX5", "124A", "201A"]
WIRELESS = ["100A", "101A", "101C", "101D", "101E", "101F", "102A", "103A", "108A", "109A", "110A", "114A",
            "119A", "120A", "121A", "122A", "123A", "127A", "130A", "131A", "132A"]
d = pymupdf.open(sys.argv[1])

def lines(page):
    for b in page.get_text('dict')['blocks']:
        for l in b.get('lines', []):
            t = ''.join(s['text'] for s in l['spans']).strip()
            if t: yield t, l['bbox']

out = []
for pg in (1, 2):
    L = list(lines(d[pg - 1]))
    rooms = {}
    for t, (x0, y0, x1, y1) in L:
        if re.fullmatch(r'\d{3}', t) and abs((x1 - x0) - 13.0) < 1:
            # the room name is the line just above its number box
            above = [(y1 - b[3], n) for n, b in L if 0 < y0 - b[3] < 14 and b[0] < x1 + 30 and b[2] > x0 - 30 and not re.fullmatch(r'\d{3}', n)]
            rooms.setdefault(t, []).append(((x0 + x1) / 2, (y0 + y1) / 2, min(above)[1] if above else ''))
    for t, (x0, y0, x1, y1) in L:
        if t in WIRED + WIRELESS:
            cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
            num = t[:3]
            cand = rooms.get(num, [])
            name = min(cand, key=lambda r: (r[0] - cx) ** 2 + (r[1] - cy) ** 2)[2].title() if cand else ''
            if t.startswith('EX'): name = {'EX1': 'Main Entry', 'EX2': 'Harrison Street Exit', 'EX3': 'Loading Dock Stair',
                                            'EX4': 'Existing Stair A', 'EX5': 'Corridor 003 to Existing Building'}[t]
            room = f'{name} {num}'.strip() if num.isdigit() and name else name
            out.append({"door": t, "page": pg, "pt": [round(cx, 1), round(cy, 1)], "kind": "wired" if t in WIRED else "wireless", "room": room})
found = {o['door'] for o in out}
missing = [t for t in WIRED + WIRELESS if t not in found]
if missing: sys.exit(f'missing door tags: {missing}')
json.dump(out, sys.stdout, indent=1)
