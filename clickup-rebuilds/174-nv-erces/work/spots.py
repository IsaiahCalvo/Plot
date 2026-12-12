"""Wilson's Demarest spots (RoMBoM pp. 8-9, slide points read with PyMuPDF) to Sheet inches, as device add / part rows.
usage: python3 -I spots.py <sheets.json from plot sheet list> <out dir>   writes devices.json, donor.json, spots.json
Slide 8 (floor 1): plan picture xref 575 at 36,139.6 to 727.2,491.0 pt (2881 x 1465 px). Slide 9 (floor 2): xref 926 at
36,142.3 to 727.2,488.4 pt (2877 x 1441 px). Antenna n is Wilson's numbered circle n; S1-S5 the orange splitter diamonds."""
import json, sys

ANT = {1: (77.5, 331.6), 2: (153.5, 331.6), 3: (208.8, 331.6), 4: (305.6, 331.6), 5: (357.4, 331.6), 6: (112.0, 270.1),
       7: (181.1, 270.1), 8: (291.7, 256.0), 9: (353.9, 256.0), 10: (395.4, 280.6), 11: (322.8, 214.6), 12: (381.5, 214.6),
       13: (478.3, 214.6), 14: (519.8, 214.6), 15: (312.4, 185.7), 16: (457.6, 305.2), 17: (385.0, 386.1), 18: (544.0, 298.2),
       19: (544.0, 343.9), 20: (544.0, 393.1), 21: (595.8, 256.0), 22: (651.1, 256.0), 23: (616.6, 199.8), 24: (697.4, 192.8),
       25: (697.4, 280.6), 26: (423.0, 444.0), 27: (485.2, 444.0), 28: (595.8, 444.0), 29: (647.6, 444.0)}
SPL = {1: (432.0, 214.1), 2: (246.8, 331.1), 3: (544.0, 255.6), 4: (544.0, 443.6), 5: (697.4, 255.6)}
# Tap per antenna from Wilson's schematic (pp. 10-11, the SOW breakdown); end-of-run antennas have none.
TAP = {12: 20, 9: 15, 11: 15, 15: 15, 8: 13, 10: 6, 3: 10, 7: 8, 2: 6, 6: 5, 4: 6, 5: 5, 13: 20, 14: 20, 21: 10, 23: 6,
       22: 6, 18: 13, 19: 13, 20: 8, 27: 3, 28: 3}
TYPICAL = {3: 'M2', 5: 'M3', 6: 'M4', 8: 'M5', 10: 'M6', 13: 'M7', 15: 'M8', 20: 'M9'}   # make-specs.py
# Rooms and corridors the spots sit in, off Wilson's plan and schematic zone names.
WHERE = {1: 'Corridor by F110', 2: 'Corridor by E110', 3: 'Corridor by E109', 4: 'Corridor by E100', 5: 'Corridor by Boiler Rm',
         6: 'Auditorium', 7: 'E111', 8: 'Gymnasium', 9: 'Weight Room', 10: 'Girls Locker Rm', 11: 'Corridor by Gymnasium',
         12: 'Corridor by Weight Room', 13: 'Corridor by G120', 14: 'Corridor by G121', 15: 'Aux Gym', 16: 'Cafeteria',
         17: 'Deliveries', 18: 'Corridor by B120', 19: 'Corridor by B122', 20: 'Corridor by B123', 21: 'Corridor by H113',
         22: 'Corridor by H116', 23: 'Main Gym', 24: 'Corridor by J105', 25: 'Corridor by J107', 26: 'Corridor by C107',
         27: 'Corridor by C109', 28: 'Corridor by Clerks', 29: 'Corridor by Nurse'}
BRANCH_TAP = (420.0, 214.6)       # first on the west trunk out of S1, where the spur to antennas 10 and 16 leaves it (schematic p. 10)
RISER = (432.0, 240.4)            # Wilson's R, the riser from the 2nd-floor BDA
BDA = (433.5, 220.2)              # slide 9: the BDA box in the 2nd-floor JC
DONOR = (485.3, 157.9)            # slide 9: the roof donor triangle
PENETRATION = (414.7, 176.9)      # slide 9: the new sidewall entry

def mapper(plan, x0, y0, w, h, px, py):
    b, k = plan['box'], plan['pointIn']
    return lambda p: [round(b['x'] + (p[0] - x0) / w * px * k, 3), round(b['y'] + (p[1] - y0) / h * py * k, 3)]

sheets = {s['sheet']: s for s in json.load(open(sys.argv[1]))['result']}
f1 = mapper(sheets['B01']['plan'], 36, 139.6, 691.2, 351.4, 2881, 1465)
f2 = mapper(sheets['B02']['plan'], 36, 142.3, 691.2, 346.1, 2877, 1441)
rows = [{'block': 'BDA', 'sheet': 'B02', 'at': ','.join(map(str, f2(BDA))), 'location': 'JC (2nd floor)', 'typical': 'M1'}]
for k in range(1, 6):
    rows.append({'block': 'SPL', 'sheet': 'B01', 'at': ','.join(map(str, f1(SPL[k]))), 'location': f'Above ceiling (Wilson S{k})', 'typical': 'M11'})
rows.append({'block': 'SPL', 'sheet': 'B01', 'at': ','.join(map(str, f1(BRANCH_TAP))), 'location': 'Above ceiling (spur tap)', 'typical': 'M12'})
for k in range(1, 30):
    rows.append({'block': 'ANT', 'sheet': 'B01', 'at': ','.join(map(str, f1(ANT[k]))), 'location': WHERE[k],
                 'typical': TYPICAL[TAP[k]] if k in TAP else 'M10', 'description': f'Wilson antenna {k}'})
json.dump(rows, open(f'{sys.argv[2]}/devices.json', 'w'), indent=1)
json.dump({'riser': f1(RISER), 'donor': f2(DONOR), 'penetration': f2(PENETRATION), 'bda': f2(BDA)}, open(f'{sys.argv[2]}/spots.json', 'w'))
# The donor on the roof over floor 2, no aim (Wilson: "aim / RSSI by rooftop sweep"); the closet's tag at the BDA and its
# riser spot at Wilson's R on floor 1.
json.dump([{'device': 'BDA-2-01', 'part': 'DON', 'sheet': 'B02', 'at': ','.join(map(str, f2(DONOR))), 'tag': 'DON-1'}],
          open(f'{sys.argv[2]}/donor-part.json', 'w'))
xy = lambda p: ','.join(map(str, p))
lab = lambda p, dx, dy: f'{p[0] + dx:.3f},{p[1] + dy:.3f}'
open(f'{sys.argv[2]}/closet.sh', 'w').write(
    f'node bin/plot.mjs closet spot "$1" MDF --sheet B02 --at {xy(f2(BDA))} --label {lab(f2(BDA), -2.5, 1.2)}\n'
    f'node bin/plot.mjs closet spot "$1" MDF --sheet B01 --at {xy(f1(RISER))} --label {lab(f1(RISER), -2.2, 0.9)} --riser\n')
print(len(rows), 'rows')
