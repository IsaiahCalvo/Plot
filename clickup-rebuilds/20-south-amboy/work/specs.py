# Job Typicals for South Amboy, copied from EDC library C1 / M4 / I6 and changed to the parts the calc buys.
import json, copy, os
D = os.path.dirname(os.path.abspath(__file__)) + '/spec/'
c1 = json.load(open(D + 'lib-door-c1.json')); m4 = json.load(open(D + 'lib-misc-m4.json')); i6 = json.load(open(D + 'lib-alarm-i6.json'))

# C3: Schlage NDEB wireless cylindrical lock on a GWE gateway (80 classroom / office / toilet doors)
nd = copy.deepcopy(c1); nd['code'] = 'C3'; nd['title'] = 'Door Type C3 Layout and Wiring'
nd['parts'][0]['keyText'] = 'GRI, Door Position Switch, Surface Mount, Armored, GA-4460A, wired to the lock\'s DPS input'
nd['parts'][0]['productId'] = 'GRI GA-4460A'
nd['parts'][1]['keyText'] = 'Schlage, Wireless Cylindrical Lock with Card Reader, REX and Door Position Input, 4 AA Batteries, NDEBJCO6-RHO-626-13-247'
nd['parts'][1]['productId'] = 'Schlage NDEB'
nd['parts'].append({"id": "TA", "kind": "other", "label": "Trim Adapter Plate", "keyText": "TrimCo, Unit Lock to Cylindrical Adapter Plate, 5022 630", "productId": "TrimCo 5022", "size": {"w": 4, "h": 10, "d": 0.25}, "mount": {"heightIn": 38, "ref": "floor"}, "slot": "latchEdge", "face": "both", "terminals": []})
nd['notes']['paragraphs'] = [
    "Ingress: The lock reads the card and sends it by radio to its gateway (Schlage GWE, Type M10), which passes it to the Mercury MP1502 over RS-485. A valid card unlocks the outside lever.",
    "Egress: Free egress at all times by the inside lever. The lock's REX and door position input report by radio.",
    "Fire Alarm Condition: Battery lock, no wire to cut. It stays as it is (fail as-is); the inside lever always lets people out.",
    "Conversion: Remove the existing unit lock. Fit the TrimCo 5022 adapter plate, then the NDEB on the plate. EDC is not responsible for door damage or door faults found during the conversion.",
    "Door Position: Fit the GA-4460A on the frame head, latch side, and wire it to the lock's DPS input.",
    "No Cable: Pull no cable to the door. Link the lock to its GWE at setup; keep it in the GWE's radio range (field verify at the survey).",
    "Batteries: EDC fits the first set of AA batteries. Change them every 12 to 24 months (not in EDC's scope).",
]
json.dump(nd, open(D + 'C3.json', 'w'), indent=1)

# C4: Schlage AD-400 wireless exit trim on an existing VD 98/99 exit device, on a PIM400-1501 (11 doors)
ad = copy.deepcopy(c1); ad['code'] = 'C4'; ad['title'] = 'Door Type C4 Layout and Wiring'
ad['parts'][1]['keyText'] = 'Schlage, Wireless Exit Trim for Von Duprin 98/99, Card Reader, REX and DPS, 4 AA Batteries, AD-400-993S-70-MT (993R rim at one door)'
ad['parts'][1]['productId'] = 'Schlage AD-400-993S-70-MT'
ad['notes']['paragraphs'] = [
    "Ingress: The trim reads the card and sends it by radio to its gateway (Schlage PIM400-1501, Type M11). A valid card unlocks the outside trim.",
    "Egress: Free egress at all times by the existing exit device. The trim's REX and door position switch report by radio.",
    "Fire Alarm Condition: Battery lock, no wire to cut. It stays as it is (fail as-is); the exit device always lets people out.",
    "Exit Device: The AD-400 fits the existing Von Duprin 98/99. Exit devices are by others; a device that does not take the trim needs a new one, priced apart.",
    "No Cable: Pull no cable to the door. Link the lock to its PIM400-1501 at setup (AD-400 guide pp.8, 14).",
    "Batteries: EDC fits the first set of AA batteries. Change them every 12 to 24 months (not in EDC's scope).",
]
json.dump(ad, open(D + 'C4.json', 'w'), indent=1)

# M10: Schlage GWE wired gateway on the MP1502 RS-485, 18/4 shielded daisy chain (32 gateways)
gw = copy.deepcopy(m4); gw['code'] = 'M10'
p = gw['parts'][0]; p['label'] = 'Wireless Gateway'; p['keyText'] = 'Schlage, ENGAGE Wired Gateway (runs as a PIM400 on RS-485), 12/24 VDC, MC-GWE'; p['productId'] = 'Schlage GWE'
p.pop('stencil', None); p.pop('drawMa', None)
gw['context']['views'][0]['caption'] = 'Wireless Gateway - Wall Elevation'
gw['parts'][0]['id'] = 'GWE'; gw['deviceOrder'] = ['GWE']; gw['context']['views'][0]['parts'] = ['GWE']; gw['context']['views'][0]['at'] = {'GWE': 24}; gw['context']['views'][0]['dims'] = ['GWE']
cab = gw['cables'][0]; cab['id'] = 'D3'; cab['code'] = 'D3'; cab['label'] = 'GWE-xx-yy'; cab['home'] = 'To Access Control Panel (MP1502 RS-485, Trove1)'
for c in cab['conductors']:
    for t in c['to']: t['part'] = 'GWE'
gw['avLines'] = [{"cable": "D3", "drops": [{"part": "GWE", "lands": ["TDA-", "RDB+", "+", "-"]}]}]
gw['labelLegend'] = ["Cable Label:", "xx-Floor Number", "yy-Gateway Number"]
gw['notes']['paragraphs'] = [
    "1. Mercury MP1502 terminations (Trove1): D3 White A, Green B on the RS-485 bus; Red +, Black − from the Trove's 12 VDC supply.",
    "2. Daisy chain the gateways on one shielded 18/4 (D3) from the Trove1, up to 8 GWE on each MP1502. Land the shield at the panel only.",
    "3. Mount the GWE above the ceiling or high on the corridor wall, antenna clear of metal, central to the doors it serves (Type C3).",
    "4. Terminate the last GWE on each chain with the RS-485 end-of-line jumper.",
    "5. Confirm the GWE draw and radio range on Schlage's data sheet before you size the Trove supply.",
]
json.dump(gw, open(D + 'M10.json', 'w'), indent=1)

# M11: Schlage PIM400-1501 (PIM400 with a Mercury LP1501 inside), PoE on one CAT6 (4 hubs)
ph = copy.deepcopy(m4); ph['code'] = 'M11'
p = ph['parts'][0]; p['id'] = 'PIM'; p['label'] = 'Wireless Hub with Controller'
p['keyText'] = 'Schlage, PIM400 Wireless Hub with Mercury LP1501 Controller, PoE, up to 16 AD-400 locks, MC-PIM400-1501-LC'; p['productId'] = 'Schlage PIM400-1501'
p.pop('stencil', None); p.pop('drawMa', None)
p['terminals'] = [{"name": "ETH", "text": "Ethernet (PoE)", "role": "data", "jack": "rj45", "blockStart": True}]
p['poe'] = {"class": 0, "watts": 12.95}
ph['context']['views'][0]['caption'] = 'Wireless Hub - Wall Elevation'
ph['cables'] = [{"id": "A1", "code": "A1", "label": "WH-xx-yy", "home": "To Network Switch (PoE)", "conductors": [{"color": "CAT6", "to": [{"part": "PIM", "terminal": "ETH"}]}]}]
ph['avLines'] = [{"cable": "A1", "drops": [{"part": "PIM", "lands": ["ETH"]}]}]
ph['labelLegend'] = ["Cable Label:", "xx-Floor Number", "yy-Hub Number"]
ph['notes']['paragraphs'] = [
    "1. One CAT6 (A1) from a PoE switch port powers the hub and its LP1501 and carries its data. EDC runs the cable; the network is by others.",
    "2. Mount the hub upright with the antenna up, 1 in clear of metal on every side, central to the AD-400 doors it serves (Type C4).",
    "3. One hub serves up to 16 AD-400 locks (Schlage PIM400 data sheet 104447).",
    "4. Confirm the PoE class on Schlage's PIM400-1501 data sheet; 12.95 W is the 802.3af limit.",
]
json.dump(ph, open(D + 'M11.json', 'w'), indent=1)

# I7: door position monitor point on a Mercury MR16IN / MP1502 input, up to 6 doors in series on one point (17 points)
mp = copy.deepcopy(i6); mp['code'] = 'I7'
be = mp['parts'][0]; be['label'] = 'Input Module'; be['nameLines'] = ["Input Module (or Controller Input)", "(Mercury MR16IN or MP1502 IN)"]
be['keyText'] = 'Mercury, 16-Input Module, MC-MR16IN-S3'; be['productId'] = 'Mercury MR16IN'; be.pop('drawMa', None)
be['terminals'] = [{"name": "IN1", "text": "IN1", "role": "signal", "zone": {"loop": "Input 1", "end": "hi", "eolOhms": 1000}, "blockStart": True},
                   {"name": "IN1 RTN", "text": "IN1", "role": "signal", "zone": {"loop": "Input 1", "end": "lo", "eolOhms": 1000}}]
dpc = mp['parts'][1]; dpc['nameLines'] = ["Door Position Contact", "(GRI GA-4460A)"]; dpc['keyText'] = 'GRI, Door Position Contact, Mini Surface Mount, Armored Cable, Closed Loop, GA-4460A'; dpc['productId'] = 'GRI GA-4460A'
cab = mp['cables'][0]; cab['id'] = 'E2'; cab['code'] = 'E2'; cab['label'] = 'DP-xx-yy'
for c in cab['conductors']:
    for t in c['to']:
        if t['part'] == 'BE': t['terminal'] = 'IN1' if t['terminal'] == 'Z1' else 'IN1 RTN'
mp['avLines'] = [{"cable": "E2", "from": {"part": "BE", "lands": ["IN1", "IN1 RTN"]}, "drops": [{"part": "DPC", "lands": ["A", "B"]}]}]
mp['context']['cableCallout'] = ["18/2 Cable (E2)", "thru J-hooks or 3/4\" conduit"]
mp['operation'] = {"heading": "Door Position Monitor Point", "paragraphs": ["Every contact on the point is closed while its door is shut. Opening any door on the point opens the input; the panel reports door ajar. A cut or shorted wire reads as trouble."]}
mp['notes']['paragraphs'] = [
    "1. Switch on the frame head, magnet on the door's top edge, latch side, aligned.",
    "2. One point can take up to 6 doors: wire their contacts in series on one 18/2 (E2) and home run it to the Trove2 in the MDF.",
    "3. The end-of-line resistor goes in series at the last contact on the point, never at the panel, so the whole loop is supervised.",
    "4. Land the point on an MR16IN input (or an MP1502 input) and program it Normally Closed, supervised, in MonitorCast.",
    "5. Remove the existing Verkada wireless sensor at each door. Patch and paint by others.",
]
json.dump(mp, open(D + 'I7.json', 'w'), indent=1)
print('ok')
