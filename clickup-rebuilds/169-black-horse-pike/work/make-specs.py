# Black Horse Pike Typicals from Northern Valley's (job 106): heads with two donors (east and west, per EDC's band table),
# this job's calculator parts (tap 859114, surge 859902, panel 311135), and low-profile domes with reflector (314406) upstairs.
# usage: make-specs.py <work dir holding nv-M1..nv-M6.json>, writes m1..m8.json there. Chain (Nov 17 rebuild, see build-typicals.sh):
# library M7 -> rewire-103.py -> 106's make-specs.py -> nv-M*.json by `plot spec from` -> this script.
import json,copy,sys
W=sys.argv[1]
def load(m): return json.load(open(f'{W}/nv-{m}.json'))
def swap(s,old,new,desc=None):
    t=json.dumps(s); t=t.replace(old,new); return json.loads(t)
def fix_parts(s):
    s=swap(s,'Tap, -7 dB, 600-4000 MHz, 50 Ohm, 859120','Tap, -7 dB, Wide Band, 50 Ohm, N Connectors, 859114')
    s=swap(s,'Tap, -7 dB, 600-4000 MHz, 50 Ohm','Tap, -7 dB, Wide Band, 50 Ohm, N Connectors')
    s=swap(s,'WilsonPro 859120','WilsonPro 859114'); s=swap(s,'"859120"','"859114"'); s=swap(s,'tap 859120','tap 859114'); s=swap(s,'taps 859120','taps 859114')
    s=swap(s,'Lightning Arrestor, DC-6000 MHz, 50 Ohm, 850050','Lightning Surge Protector, N-Female, 50 Ohm, 859902')
    s=swap(s,'Lightning Arrestor, DC-6000 MHz, 50 Ohm','Lightning Surge Protector, N-Female, 50 Ohm')
    s=swap(s,'WilsonPro 850050','WilsonPro 859902'); s=swap(s,'"850050"','"859902"')
    return s
def head(m,code,title):
    s=fix_parts(load(m)); s['code']=code; s['subtitle']=title
    drop={'DON3','SP3'}
    s['parts']=[p for p in s['parts'] if p['id'] not in drop]
    s['cables']=[c for c in s['cables'] if c['id'] not in('DN3','DN3A')]
    s['avLines']=[l for l in s['avLines'] if l['cable'] not in('DN3','DN3A')]
    for l in s['avLines']:
        if 'drops' in l: l['drops']=[x for x in l['drops'] if x['part'] not in drop]
    for c in s['cables']:
        for cd in c.get('conductors',[]):
            if 'to' in cd: cd['to']=[x for x in cd['to'] if x['part'] not in drop]
        if 'home' in c: c['home']=c['home'].replace('Types M4, M5, M6','Types M3 to M8')
    s['notes']['paragraphs'][3]=s['notes']['paragraphs'][3].replace('(Type M4)','(Types M3, M5, M7)').replace('(Types M5, M6)','(Types M4, M6, M8)')
    s['deviceOrder']=[x for x in s['deviceOrder'] if x not in drop]
    v=s['context']['views'][0]
    v['parts']=[x for x in v['parts'] if x not in drop]; v['at']={k:v['at'][k] for k in v['parts']}
    v['runs']=[r for r in v['runs'] if r['from'] not in drop and r.get('to') not in drop]
    for r in s.get('rows',[]):
        if '314411' in r['words']: r['description']='Wide Band Directional Donor Antenna, 700-2700 MHz (two per amplifier, east and west; 1 in the kit)'
        if '859902' in r['words']: r['description']='Lightning Surge Protector, N-Female, 50 Ohm (one per donor; 1 in the kit)'
    # Donor runs (donor to surge to amplifier) are outdoor coax J3, Wilson-400 952301, which EDC buys apart from the
    # plenum J2 indoors (legend: 900 ft outdoor, 3,300 ft plenum; gap 16).
    for c in s['cables']:
        if c['id'].startswith('DN'): c['code']='J3'
    for r in v['runs']:
        if r['from'] in ('DON','DON2','SP','SP2') and r.get('to') in ('SP','SP2','AMP') and r.get('words'): r['words']=['J3']
    pp=s['notes']['paragraphs']
    pp[2]=pp[2].rstrip()+' Donor runs (donor to surge to amplifier) are J3: Wilson-400 outdoor coax, 952301.'
    pp[5]='6. Two donors per amplifier on one pole and non-penetrating roof mount (NP-60-200), each with its own surge protector: one aimed West (Bands 25/4 and 5) and one East (Band 12/13), per the optimization result. Commercial AT&T / T-Mobile / Verizon only: not FirstNet / ERCES.'
    pp[4]=pp[4].replace('LENSUPS1500a','LENSUPS1500')
    return s
json.dump(head('M1','M1','Cellular Booster Head End, WilsonPro 4330'),open(f'{W}/m1.json','w'),indent=1)
json.dump(head('M3','M2','Cellular Booster Head End, WilsonPro 1300'),open(f'{W}/m2.json','w'),indent=1)
m3=fix_parts(load('M4')); m3['code']='M3'; json.dump(m3,open(f'{W}/m3.json','w'),indent=1)
m4=fix_parts(load('M5')); m4['code']='M4'; json.dump(m4,open(f'{W}/m4.json','w'),indent=1)
def panel(s0,tap):
    s=copy.deepcopy(s0)
    s=swap(s,'Wall Mount Panel Antenna, 600-4000 MHz, 50 Ohm, 311243','Wall Mount Panel Antenna, 700-2700 MHz, 50 Ohm, N-Female, 311135')
    s=swap(s,'Wall Mount Panel Antenna, 600-4000 MHz, 50 Ohm','Wall Mount Panel Antenna, 700-2700 MHz, 50 Ohm, N-Female')
    s=swap(s,'WilsonPro 311243','WilsonPro 311135'); s=swap(s,'"311243"','"311135"')
    return s
m6=panel(load('M6'),False); m6['code']='M6'; m6['subtitle']='Wall Panel Antenna, End of Run'
m6['notes']['paragraphs'][2]='3. Panel high on the wall (about 15 ft in a gym or the atrium), aimed across the room.'
json.dump(m6,open(f'{W}/m6.json','w'),indent=1)
# Panel with tap: the dome-with-tap spec with its antenna swapped for the panel part.
pan=[p for p in m6['parts'] if p['id']=='DM1'][0]
m5=copy.deepcopy(m3); m5['code']='M5'; m5['subtitle']='Wall Panel Antenna with -7 dB Tap'
m5['parts']=[copy.deepcopy(pan) if p['id']=='DM1' else p for p in m5['parts']]
m5['rows']=[r if '304412' not in r['words'] else [x for x in m6['rows'] if '311135' in x['words']][0]|{'key':r['key']} for r in m5['rows']]
m5['context']['views'][0]['caption']='Wall Section - Wall Panel Antenna with -7 dB Tap'
m5['notes']['paragraphs'][2]='3. Panel high on the wall (about 15 ft in a gym, auditorium or atrium), aimed across the room; tap above the nearest ceiling.'
json.dump(m5,open(f'{W}/m5.json','w'),indent=1)
def lp(s0,code,sub):
    s=copy.deepcopy(s0); s['code']=code; s['subtitle']=sub
    s=swap(s,'4G Dome Antenna, Indoor, 50 Ohm, 304412','Enterprise Low Profile Dome Antenna with Reflector 904407 and Hard Ceiling Mount, N-Female, 314406')
    s=swap(s,'4G Dome Antenna, Indoor, 50 Ohm','Enterprise Low Profile Dome Antenna with Reflector and Hard Ceiling Mount, N-Female')
    s=swap(s,'WilsonPro 304412','WilsonPro 314406'); s=swap(s,'"304412"','"314406"')
    s=swap(s,'Dome Antenna','Low Profile Dome Antenna')
    s=swap(s,'Low Profile Low Profile','Low Profile'); s['subtitle']=sub
    s['notes']['paragraphs'][2]='3. Low profile dome with its reflector 904407 at the plan spot, on the hard ceiling mount, 6 ft from where people stand.'
    return s
json.dump(lp(m3,'M7','Low Profile Dome Antenna with Reflector, -7 dB Tap'),open(f'{W}/m7.json','w'),indent=1)
json.dump(lp(m4,'M8','Low Profile Dome Antenna with Reflector, End of Run'),open(f'{W}/m8.json','w'),indent=1)
# Nov 17 rebuild: the copied specs carry their old codes in the title and the THRU home; one pass puts this job's codes in.
for k in range(1,9):
    f=f'{W}/m{k}.json'; s=json.load(open(f))
    s['title']=f'Miscellaneous Type M{k} Layout and Wiring'
    for c in s['cables']:
        if c.get('home','').startswith('To Next Dome on the Run'): c['home']='To Next Antenna on the Run (Types M3 to M8)'
    s['notes']['paragraphs']=[p.replace('ending on a dome (Type M5)','ending on a dome (Type M4)') for p in s['notes']['paragraphs']]
    if k in (5,6):   # a 15 ft wall panel drew above the 11 ft roof line of the copied dome section (gap 169): a 20 ft gym wall
        v=s['context']['views'][0]; s['context']['ceilingIn']=v['ceilingIn']=240; v['roofIn']=264
        v['caption']='Wall Section - '+s['subtitle']
        for p in s['parts']:
            if p['id']=='TAP': p['mount']={'heightIn':250,'ref':'floor'}
    json.dump(s,open(f,'w'),indent=1)
