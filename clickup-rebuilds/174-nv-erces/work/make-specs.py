# Northern Valley Demarest ERCES Typicals, from Black Horse Pike's cellular specs (job 169 chain: library M7 -> 103 -> 106 -> 169).
# usage: make-specs.py <169 work dir holding m2.json, m3.json, m4.json> <out dir>   writes m1..m11.json
# Facts: Wilson's ERCES wall footprint (Rev C, RoMBoM p. 23): BDA ports BATTERY, ANNUNCIATOR / ACCESSORY, DONOR and SERVICE
# (4.3-10 F), GUI (RJ-45), 110-240VAC, ALARM RELAY; BDA 14.88 x 19.48 x 7.0 in body (19.0 in wide with brackets), 66 lb;
# BBU 28.7 x 16.7 x 10.8 in, 171 lb; annunciator 6.10 x 5.12 x 1.18 in, RS-485 at 9,600 bps on CAT 5e / CAT 6, 12-40 VDC,
# 150 mA. Parts and counts: Wilson's RoMBoM pp. 7, 15-17 and Gabe Adams's Nov 10 BOM.
import json, copy, sys
B, O = sys.argv[1], sys.argv[2]
def load(m): return json.load(open(f'{B}/{m}.json'))
def save(s, k): json.dump(s, open(f'{O}/m{k}.json', 'w'), indent=1)
n = lambda name, text: {'name': name, 'text': text, 'jack': 'n', 'role': 'data'}

# ---- M1 head end: from 169's M2 (1300 head end, two donors) cut to one donor, the BDA, its battery and annunciator.
s = load('m2'); s['code'] = 'M1'
s['title'] = 'Miscellaneous Type M1 Layout and Wiring'
s['subtitle'] = 'ERCES Head End, Wilson Public Safety BDA 770001, Class A 1 W'
keep = {'DON', 'MST', 'SP', 'BB', 'TGB'}
parts = {p['id']: p for p in s['parts'] if p['id'] in keep}
parts['DON'].update(keyText='Wilson Connectivity, Wideband Directional Donor Antenna, 600-4000 MHz, 311245', productId='Wilson 311245')
parts['MST'].update(keyText='Wilson Connectivity, Non-Penetrating Roof Mount, 5 ft x 2-3/8 in Mast Sled, W606-0001', productId='Wilson W606-0001', byOthers=False)
# EDC buys the backboard (ER-PLY) and the ground bar kit (ER-GNDBAR) on this job (Nov 10 BOM), not by others.
parts['BB'].update(keyText='3/4" Fire-Rated Plywood Equipment Backboard, 4\'-0" x 8\'-0"', productId='Plywood backboard', byOthers=False)
parts['TGB'].update(keyText='Ground Bar Kit with Lugs, Bonded to the Building Grounding Electrode', productId='Ground bar kit', byOthers=False)
mat = {'id': 'MAT', 'kind': 'mountKit', 'label': 'Roof Mat', 'qty': 2, 'keyText': 'Wilson Connectivity, Anti-Skid Roof Mat, 1/2 x 18 x 48 in, W606-0002',
       'productId': 'Wilson W606-0002', 'size': {'w': 1, 'h': 1, 'd': 0}, 'mount': {'heightIn': 168, 'ref': 'floor'}, 'slot': 'overDoor',
       'face': 'both', 'role': 'remote', 'terminals': []}
parts['SP'].update(label='Lightning Arrestor', keyText='Wilson Connectivity, Lightning Arrestor, DC-6000 MHz, 50 Ohm, N-Female, 850050', productId='Wilson 850050')
bda = {
  'id': 'AMP', 'kind': 'amplifier', 'label': 'Public Safety BDA',
  'keyText': 'Wilson Connectivity, Public Safety BDA, 700/800 MHz, Class B 1 W Base, UL 2524, 770001', 'productId': 'Wilson 770001',
  'size': {'w': 19.0, 'h': 19.48, 'd': 7.0}, 'mount': {'heightIn': 60, 'ref': 'floor'}, 'slot': 'backboard', 'face': 'both',
  'terminals': [n('DONOR', 'DONOR'), n('SERVICE', 'SERVICE'),
                {'name': 'ALM', 'text': 'ALARM RELAY', 'role': 'signal'},
                {'name': 'AC', 'text': '110-240VAC', 'jack': 'cord', 'role': 'mains'},
                {'name': 'GUI', 'text': 'GUI', 'jack': 'rj45', 'role': 'data'},
                {'name': 'BAT', 'text': 'BATTERY', 'jack': 'cord', 'role': 'data'},
                {'name': 'ANN', 'text': 'ANNUNCIATOR / ACCESSORY', 'role': 'data'}],
}
lic = {'id': 'LIC', 'kind': 'other', 'label': 'BDA License', 'keyText': 'Wilson Connectivity, Class A 1 W Software License for the 770001, 770052',
       'productId': 'Wilson 770052', 'size': {'w': 1, 'h': 1, 'd': 0}, 'mount': {'heightIn': 60, 'ref': 'floor'}, 'slot': 'backboard',
       'face': 'both', 'role': 'remote', 'terminals': []}
bbu = {'id': 'BBU', 'kind': 'other', 'label': 'Battery Backup, 24 Hour', 'qty': 1,
       'keyText': 'Wilson Connectivity, 24-Hour BDA Battery Backup Kit, Two UL 2524 Enclosures, 4 x 100 Ah, 772002', 'productId': 'Wilson 772002',
       'size': {'w': 28.7, 'h': 16.7, 'd': 10.8}, 'mount': {'heightIn': 12, 'ref': 'floor'}, 'slot': 'backboard', 'face': 'both',
       'terminals': [{'name': 'BAT', 'text': 'BDA ACCESS PORT', 'jack': 'cord', 'role': 'data'}]}
ra = {'id': 'RA', 'kind': 'other', 'label': 'Remote Annunciator', 'keyText': 'Wilson Connectivity, Public Safety Remote Annunciator, RS-485, 780001',
      'productId': 'Wilson 780001', 'size': {'w': 6.10, 'h': 5.12, 'd': 1.18}, 'mount': {'heightIn': 60, 'ref': 'floor'}, 'slot': 'wall',
      'face': 'both', 'drawMa': 150, 'terminals': [{'name': 'RS485', 'text': 'RS485', 'role': 'data'}]}
s['parts'] = [parts['DON'], parts['MST'], mat, parts['SP'], bda, lic, bbu, ra, parts['BB'], parts['TGB']]
s['leadPart'] = 'AMP'
coax = lambda i, f, t, code, label=None: {'id': i, 'code': code, **({'label': label} if label else {}), 'from': f, 'plugTo': t, 'connector': 'none', 'conductors': []}
s['cables'] = [
  coax('DN1', 'DON', 'SP:ANT', 'J3', 'DN-yy-zz'), coax('DN1A', 'SP', 'AMP:DONOR', 'J3'),
  {'id': 'IN1', 'code': 'J2', 'label': 'IN-yy-zz', 'from': 'AMP', 'home': 'To Splitter S1 and the DAS Trunk (see plan)', 'connector': 'none', 'conductors': []},
  {'id': 'BAT', 'code': '', 'from': 'AMP', 'plugTo': 'BBU', 'inRack': True, 'connector': 'none', 'conductors': []},
  {'id': 'ANN', 'code': 'A1', 'label': 'RA-yy-zz', 'from': 'AMP', 'plugTo': 'RA', 'connector': 'none', 'conductors': []},
  {'id': 'ALM', 'code': 'E2', 'byOthers': True, 'home': 'To Fire Alarm Control Panel, Supervisory (By Others)', 'plugTo': 'AMP:ALM', 'connector': 'none', 'conductors': []},
  {'id': 'GND', 'code': '', 'tickText': '#6 AWG Cu', 'home': 'To Ground Bar', 'homeRoles': {'Green': 'ground'},
   'conductors': [{'color': 'Green', 'to': [{'part': 'SP', 'terminal': 'GND'}]}]},
  {'id': 'PWR', 'code': '', 'home': 'To Dedicated 120 VAC Circuit (By Others)', 'plugTo': 'AMP:AC', 'conductors': []},
]
link = lambda c, f, o, t, i: {'cable': c, 'from': {'part': f, 'lands': [o]}, 'drops': [{'part': t, 'lands': [i]}]}
s['avLines'] = [link('DN1', 'DON', 'N', 'SP', 'ANT'), link('DN1A', 'SP', 'AMP', 'AMP', 'DONOR'),
  {'cable': 'IN1', 'from': {'part': 'AMP', 'lands': ['SERVICE']}, 'drops': []},
  link('BAT', 'AMP', 'BAT', 'BBU', 'BAT'), link('ANN', 'AMP', 'ANN', 'RA', 'RS485'),
  {'cable': 'ALM', 'drops': [{'part': 'AMP', 'lands': ['ALM']}]},
  {'cable': 'GND', 'drops': [{'part': 'SP', 'lands': ['GND']}]},
  {'cable': 'PWR', 'drops': [{'part': 'AMP', 'lands': ['AC']}]}]
s['deviceOrder'] = ['DON', 'SP', 'AMP', 'BBU', 'RA']
v = s['context']['views'][0]
v['caption'] = 'Building Section - ERCES Head End'
v['parts'] = ['MST', 'DON', 'SP', 'BB', 'AMP', 'BBU', 'RA', 'TGB']
v['at'] = {'MST': 30, 'DON': 20, 'SP': 66, 'BB': 130, 'AMP': 118, 'BBU': 150, 'RA': 196, 'TGB': 96}
v['runs'] = [{'from': 'DON', 'to': 'SP', 'words': ['J3']}, {'from': 'SP', 'to': 'AMP', 'words': ['J3']},
             {'from': 'AMP', 'to': 'RA', 'words': ['A1']},
             {'from': 'SP', 'to': 'TGB', 'words': ['#6 AWG Ground'], 'dash': True, 'across': True},
             {'from': 'MST', 'to': 'TGB', 'dash': True, 'across': True}]
s.pop('rows', None)
s['notes'] = {'heading': 'Notes:', 'paragraphs': [
  '1. Lightning arrestor 850050 where the donor coax enters the building (a new sidewall entry), its ground on #6 AWG copper to the telecom ground bar. Bond the mast to the same ground (NEC 810.15, 810.21).',
  '2. Donor antenna on the ballasted roof sled with two anti-skid mats (W606-0002), aimed at the county P25 site. Set the aim and level by a rooftop sweep. Keep the donor at least 20 dB of isolation above the BDA gain (IFC 510.4.2.4).',
  '3. Donor run J3: 1/2 in outdoor coax 952006 to the BDA DONOR port. Indoor DAS J2: 1/2 in plenum coax 952003 from the SERVICE port to splitter S1. The RF ports are 4.3-10 female: use a 4.3-10 male to N female transition at each.',
  '4. All BDA connections exit the bottom panel. Leave 4 in below the BDA for connectors and drip loops. The BDA weighs 66 lb and the battery kit 171 lb loaded: check the wall backing.',
  '5. Battery kit 772002 under the BDA, cabled to the BDA BATTERY port: 24 hours of standby for the BDA only. Dedicated AC circuit by the electrical contractor.',
  '6. Remote annunciator 780001 at the fire command point, on CAT 6 (RS-485, 9,600 bps), up to 1,000 ft from the BDA. The BDA ALARM RELAY dry contacts go to the fire alarm panel as supervisory signals, wired by the fire alarm contractor (IFC 510.5.2.5).',
  '7. Class A 1 W by license 770052. 3 W or 5 W by license key if the final link budget needs it (770053, 770054).']}
save(s, 1)

# ---- Antennas: 169's dome with -7 dB tap (M3) and end of run (M4) with Wilson's 310005 omni and the tap value per antenna.
ANT = {'keyText': 'Wilson Connectivity, Low Profile Omni Ceiling Antenna, Indoor, 600-6000 MHz, N-Female, 310005', 'productId': 'Wilson 310005',
       'label': 'Low Profile Omni Antenna'}
def tap_words(db):
    if db == 10: return 'Wilson Connectivity, Tap (Directional Coupler), 10 dB, 380-6000 MHz, 781005', 'Wilson 781005'
    return f'Tap (Directional Coupler), {db} dB, 380-6000 MHz, Third Party, Part TBD', f'Tap {db} dB'
def antenna(base, code, sub, tap_db=None):
    a = load(base); a['code'] = code; a['subtitle'] = sub; a['title'] = f'Miscellaneous Type {code} Layout and Wiring'
    for p in a['parts']:
        if p['kind'] == 'serverAntenna': p.update(ANT)
        if p['id'] == 'TAP':
            words, pid = tap_words(tap_db)
            p.update(label=f'Tap, {tap_db} dB', keyText=words, productId=pid)
    a.pop('rows', None)
    for c in a['cables']:
        if c.get('home', '').startswith('To Next'): c['home'] = 'To Next Antenna on the Run (Types M2 to M10)'
        if c.get('home', '').startswith('From'): c['home'] = c['home'].replace('Amplifier INSIDE Port', 'Splitter')
    pp = a['notes']['paragraphs']
    pp[0] = '1. Coax J2: 1/2 in plenum coax 952003, N-male connectors 970014; a 6 ft plenum jumper (W603-0016) from the tap to the antenna.'
    if tap_db: pp[1] = f'2. {tap_db} dB tap above the ceiling: TAP to this antenna, THRU on down the run. Tap value per the branch balance (final by the NJ PE design).'
    pp[2] = '3. Omni antenna on the ceiling at the plan spot, in the corridor or room the plan shows.'
    v = a['context']['views'][0]; v['caption'] = v['caption'].replace('Dome Antenna', 'Omni Antenna').replace('-7 dB', f'{tap_db} dB')
    save(a, code[1:])
TAPS = [3, 5, 6, 8, 10, 13, 15, 20]
for k, db in enumerate(TAPS):
    antenna('m3', f'M{k + 2}', f'Omni Antenna with {db} dB Tap', db)
antenna('m4', 'M10', 'Omni Antenna, End of Run')

# ---- M11 2-way splitter 781001 and M12 the spur's tap (value TBD), each a Device above the ceiling at Wilson's spot.
def passive(code, sub, part, outs, notes):
    a = load('m4'); a['code'] = code; a['subtitle'] = sub; a['title'] = f'Miscellaneous Type {code} Layout and Wiring'
    a['parts'] = [part]; a['leadPart'] = part['id']; a['deviceOrder'] = [part['id']]; a.pop('rows', None)
    a['cables'] = [{'id': 'IN', 'code': 'J2', 'label': 'IN-yy-zz', 'from': part['id'], 'home': 'From the BDA SERVICE Port or the Splitter Before It', 'connector': 'none', 'conductors': []}]
    a['avLines'] = [{'cable': 'IN', 'from': {'part': part['id'], 'lands': ['IN']}, 'drops': []}]
    for k, (port, words) in enumerate(outs):
        a['cables'].append({'id': f'OUT{k + 1}', 'code': 'J2', 'label': 'IN-yy-zz', 'from': part['id'], 'home': words, 'connector': 'none', 'conductors': []})
        a['avLines'].append({'cable': f'OUT{k + 1}', 'from': {'part': part['id'], 'lands': [port]}, 'drops': []})
    a['notes']['paragraphs'] = notes
    v = a['context']['views'][0]; v['caption'] = f'Ceiling Section - {sub}'; v['parts'] = [part['id']]; v['at'] = {part['id']: 48}; v['runs'] = []
    save(a, code[1:])
tap = load('m3')['parts'][0]
spl = copy.deepcopy(tap); spl.update(id='SPL', label='Splitter, 2-Way', keyText='Wilson Connectivity, Splitter, 2-Way, 380-4000 MHz, N-Female, 781001', productId='Wilson 781001',
  terminals=[n('IN', 'INPUT'), n('OUT1', 'OUTPUT 1'), n('OUT2', 'OUTPUT 2')], face='entry')
passive('M11', 'Splitter, 2-Way', spl, [('OUT1', 'To Branch 1 (see plan)'), ('OUT2', 'To Branch 2 (see plan)')],
  ['1. Coax J2: 1/2 in plenum coax 952003, N-male connectors 970014.', '2. Splitter above the ceiling at the plan spot. Each output starts a branch of the DAS.'])
bt = copy.deepcopy(tap); words, pid = 'Tap (Directional Coupler), Value TBD, 380-6000 MHz, Part TBD', 'Tap TBD'
bt.update(label='Tap, Value TBD', keyText=words, productId=pid)
passive('M12', 'Branch Tap, Value TBD', bt, [('TAP', 'To the Spur (see plan)'), ('THRU', 'On Down the Trunk (see plan)')],
  ['1. Coax J2: 1/2 in plenum coax 952003, N-male connectors 970014.', '2. Tap above the ceiling where the spur leaves the trunk: TAP to the spur, THRU on down the trunk. Value set by the NJ PE design (Wilson: the SOW\'s 28th device).'])
print(json.dumps({f'M{k + 2}': db for k, db in enumerate(TAPS)}))
