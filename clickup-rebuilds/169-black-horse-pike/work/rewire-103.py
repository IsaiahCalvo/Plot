# Woodbury's rewired M7 (job 103, gap file 103), rebuilt Nov 17 from Plot's library M7 because the Nov 14 copy was lost.
# usage: rewire-103.py m7lib.json m7-woodbury.json   (m7lib.json = `plot spec from <job> M7` after `typical new --from-library M7`)
# 103 rewiring: split mode, 3 donors on OUTSIDE 1-3 each through its own surge, one mast; a chain of three -7 dB taps 859120
# feeding DM1-DM3, the last THRU to DM4; J2 retyped as CommScope heliax. Already in the library now (gap 103 FIXED items):
# OUT2/OUT3 on the amplifier, leadPart AMP, keyed rows buying their count. The library surge is 859902 (Woodbury bought 850050);
# kept 859902, which is the part Black Horse Pike's calculator buys.
import json, copy, sys
s = json.load(open(sys.argv[1]))
for k in ('rows', 'cableLabelRule', 'defaultCable'):
    s.pop(k, None)   # a hand-written spec, as Woodbury's was: Plot computes the rows
P = {p['id']: p for p in s['parts']}
tap = copy.deepcopy(P['TAP'])
tap.update(label='Tap, -7 dB', keyText='WilsonPro, Tap, -7 dB, 600-4000 MHz, 50 Ohm, 859120', productId='WilsonPro 859120')
# Stencil: Plot has no wilson/859120 art; the 859119 tap's art is the same box.
def clone(p, i, key):
    q = copy.deepcopy(p); q['id'] = i; q['keyAs'] = key; return q
dome = copy.deepcopy(P['DM1'])
dome['keyText'] = 'WilsonPro, Dome Ceiling Antenna, Indoor, 50 Ohm, 304412 (with Reflector 904407)'
parts = [P['DON'], clone(P['DON'], 'DON2', 'DON'), clone(P['DON'], 'DON3', 'DON'), P['MST'],
         P['SP'], clone(P['SP'], 'SP2', 'SP'), clone(P['SP'], 'SP3', 'SP'), P['AMP'], P['BB'], P['TGB'],
         tap, clone(tap, 'TAP2', 'TAP'), clone(tap, 'TAP3', 'TAP'),
         dome, clone(dome, 'DM2', 'DM1'), clone(dome, 'DM3', 'DM1'), clone(dome, 'DM4', 'DM1')]
s['parts'] = parts
def coax(i, f, t, label=None):
    c = dict(id=i, code='J2', connector='none', conductors=[], plugTo=t, **{'from': f})
    if label: c['label'] = label
    return c
def link(c, f, o, t, i): return dict(cable=c, **{'from': dict(part=f, lands=[o])}, drops=[dict(part=t, lands=[i])])
keep = {c['id']: c for c in s['cables'] if c['id'] in ('GND', 'PWR', 'NET')}
cables, lines = [], []
for k, (d, p, o) in enumerate([('DON', 'SP', 'OUT1'), ('DON2', 'SP2', 'OUT2'), ('DON3', 'SP3', 'OUT3')], 1):
    cables += [coax(f'DN{k}', d, p, 'DN-yy-zz'), coax(f'DN{k}A', p, 'AMP')]
    lines += [link(f'DN{k}', d, 'N', p, 'ANT'), link(f'DN{k}A', p, 'AMP', 'AMP', o)]
chain = [('AMP', 'IN', 'TAP'), ('TAP', 'THRU', 'TAP2'), ('TAP2', 'THRU', 'TAP3')]
for k, (f, o, t) in enumerate(chain, 1):
    cables.append(coax(f'IN{k}', f, t, 'IN-yy-zz' if k == 1 else None)); lines.append(link(f'IN{k}', f, o, t, 'IN'))
for k, (t, d) in enumerate([('TAP', 'DM1'), ('TAP2', 'DM2'), ('TAP3', 'DM3')], 1):
    cables.append(coax(f'DR{k}', t, d)); lines.append(link(f'DR{k}', t, 'TAP', d, 'N'))
cables.append(coax('IN4', 'TAP3', 'DM4')); lines.append(link('IN4', 'TAP3', 'THRU', 'DM4', 'N'))
gnd = copy.deepcopy(keep['GND']); gnd['conductors'] = [{'color': 'Green', 'to': [{'part': x, 'terminal': 'GND'} for x in ('SP', 'SP2', 'SP3')]}]
cables += [gnd, keep['PWR'], keep['NET']]
lines += [l for l in s['avLines'] if l['cable'] in ('PWR', 'NET')]
# The ground line drops on every surge protector; the library's line drops on SP alone, and a conductor landed with no
# line was drawn with no ground screw on SP2 (spec check said nothing; gap 169).
lines.insert(0, {'cable': 'GND', 'drops': [{'part': x, 'lands': ['GND']} for x in ('SP', 'SP2', 'SP3')]})
s['cables'] = cables; s['avLines'] = lines
s['deviceOrder'] = ['DON', 'DON2', 'DON3', 'SP', 'SP2', 'SP3', 'AMP', 'TAP', 'DM1', 'TAP2', 'DM2', 'TAP3', 'DM3', 'DM4']
v = s['context']['views'][0]
v['parts'] = ['MST', 'DON', 'DON2', 'DON3', 'SP', 'BB', 'AMP', 'TGB', 'TAP', 'DM1']
v['at'] = dict({k: v['at'][k] for k in v['parts'] if k in v['at']}, DON=14, DON2=24, DON3=40)   # three donors on the one mast
v['runs'] = [r for r in v['runs'] if r['from'] in v['parts'] and r.get('to') in v['parts']]
pp = s['notes']['paragraphs']
pp[2] = '3. Coax J2: CommScope AL4RPV-50 1/2 in heliax, N connectors (L4TMN-PSA), hand tight on the amplifier. Keep every dome 6 ft from where people stand.'
pp[3] = '4. Three -7 dB taps 859120 in a chain: a dome on each TAP port, the last THRU to the far dome. Reflector 904407 on each dome.'
pp[5] = '6. Split mode: three donors (700, 850, 1700-1900 MHz) on OUTSIDE 1, 2 and 3 on one pole, each with its own surge protector.'
json.dump(s, open(sys.argv[2], 'w'), indent=1)
