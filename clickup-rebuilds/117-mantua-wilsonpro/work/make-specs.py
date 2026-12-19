# Mantua Sewell School budgetary WilsonPro 1300, 2 zones: M1 head end (one donor, surge, 1300, 2-way splitter), M2 dome antenna at each problem area. From library M7 and job 106's M4.
import json, copy
m=json.load(open('lib-m7.json')); d=json.load(open('src-m4.json'))
drop={'TAP','DM1','DM2','DM3'}
m['parts']=[p for p in m['parts'] if p['id'] not in drop]
m['subtitle']='Cellular Booster Head End, WilsonPro Enterprise 1300, Two Zones'
m['deviceOrder']=['DON','SP','AMP','SPL']
m['cables']=[c for c in m['cables'] if c['id'] not in ('IN2','IN3','IN4','IN5')]
for c in m['cables']:
    if c['id']=='IN1': c.update(plugTo='SPL',label=None); c.pop('label')
m['cables']+= [
 {"id":"Z1","code":"","connector":"none","conductors":[],"from":"SPL","home":"To Dome Antenna, Zone 1 (Type M2; see plan)","tickText":"1/2 in Plenum Coax, Dome Run (see plan)","inRack":True},
 {"id":"Z2","code":"","connector":"none","conductors":[],"from":"SPL","home":"To Dome Antenna, Zone 2 (Type M2; see plan)","tickText":"1/2 in Plenum Coax, Dome Run (see plan)","inRack":True}]
m['avLines']=[a for a in m['avLines'] if a['cable'] not in ('IN2','IN3','IN4','IN5')]
for a in m['avLines']:
    if a['cable']=='IN1': a['drops']=[{"part":"SPL","lands":["IN"]}]
m['avLines']+= [{"cable":"Z1","from":{"part":"SPL","lands":["OUT1"]},"drops":[]},{"cable":"Z2","from":{"part":"SPL","lands":["OUT2"]},"drops":[]}]
v=m['context']['views'][0]; v['parts']=[p for p in v['parts'] if p not in drop]; v['at']={k:x for k,x in v['at'].items() if k not in drop}; v['at']['SPL']=150
v['runs']=[r for r in v['runs'] if r['from'] not in drop and r.get('to') not in drop]+[{"from":"AMP","to":"SPL","words":["J2"]}]
v['widthIn']=160
m['notes']['paragraphs'][3]='4. The 2-way splitter 859105 sits on the backboard beside the amplifier; each output starts one dome run on the plan to a dome antenna (Type M2), one per problem area. Equal runs keep the two zones even.'
m['notes']['paragraphs'][5]='6. Budgetary design before the survey: one wideband donor on OUTSIDE 1. If the survey finds weak bands, change to split mode (a donor per band on OUTSIDE 1-3, each with its own surge protector).'
# M2 dome
d['parts']=[p for p in d['parts'] if p['id']!='TAP']
d['subtitle']='Dome Antenna, Zone Run from the Head End Splitter'
d['deviceOrder']=['DM1']; d['leadPart']='DM1'
for c in d['cables']:
    if c['id']=='IN': c['home']='From the 2-Way Splitter at the Amplifier (Type M1)'
d['cables']=[c for c in d['cables'] if c['id'] in ('IN',)]
for a in d.get('avLines',[]): pass
d['avLines']=[a for a in d.get('avLines',[]) if a['cable']=='IN']
for a in d['avLines']: a['drops']=[{"part":"DM1","lands":["N"]}]; a.pop('from',None)
d['code']='M2'; d['title']='Miscellaneous Type M2 Detail'
cv=d['context'].get('views',[{}])
for vv in cv:
    if 'parts' in vv: vv['parts']=[p for p in vv['parts'] if p!='TAP']
    if 'at' in vv: vv['at']={k:x for k,x in vv['at'].items() if k!='TAP'}
    if 'runs' in vv: vv['runs']=[r for r in vv['runs'] if 'TAP' not in (r.get('from'),r.get('to'))]
if 'notes' in d:
    d['notes']['paragraphs']=[p for p in d['notes']['paragraphs'] if 'tap' not in p.lower()] or d['notes']['paragraphs']
m['code']='M1'
json.dump(m,open('m1.json','w'),indent=1); json.dump(d,open('m2.json','w'),indent=1)
print(json.dumps(d)[:1500])
