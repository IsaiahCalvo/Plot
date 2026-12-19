import json,copy,sys
W=sys.argv[1]; s=json.load(open(W+'/m7.json'))
P={p['id']:p for p in s['parts']}
def cp(src,new,**kw):
    q=copy.deepcopy(P[src]); q['id']=new; q.update(kw); return q
don=P['DON']; don['keyText']='WilsonPro, Wide Band Directional Antenna, 700-2700 MHz, 314411 (1 in the kit)'; don['productId']='WilsonPro 314411'
sp=P['SP']; sp['keyText']='WilsonPro, Lightning Arrestor, DC-6000 MHz, 50 Ohm, 850050 (1 in the kit)'; sp['productId']='WilsonPro 850050'
P['MST']['keyText']='Antenna Pole Mounting Assembly 901117 on Non-Penetrating Roof Mount NP-60-200'
amp=P['AMP']; amp['keyText']='WilsonPro, Enterprise 1300 Wall-Mount Kit, 460149'
amp['terminals']=[amp['terminals'][0],
  dict(amp['terminals'][0],name='OUT2',text='OUTSIDE 2'),dict(amp['terminals'][0],name='OUT3',text='OUTSIDE 3')]+amp['terminals'][1:]
tap=P['TAP']; tap['keyText']='WilsonPro, Tap, -7 dB, 600-4000 MHz, 50 Ohm, 859120'; tap['productId']='WilsonPro 859120'; tap['label']='Tap, -7 dB'
parts=[don,cp('DON','DON2',keyAs='DON'),cp('DON','DON3',keyAs='DON'),P['MST'],sp,cp('SP','SP2',keyAs='SP'),cp('SP','SP3',keyAs='SP'),
  amp,P['BB'],P['TGB'],tap,cp('TAP','TAP2',keyAs='TAP'),cp('TAP','TAP3',keyAs='TAP')]
dm=P['DM1']; dm['keyText']='WilsonPro, 4G Dome Antenna, Indoor, 50 Ohm, 304412, with Reflector 904407 (1 in the kit)'
for i in range(1,5):
    d=copy.deepcopy(dm); d['id']=f'DM{i}'
    if i>1: d['keyAs']='DM1'
    else: d.pop('keyAs',None)
    d.pop('leaf',None); parts.append(d)
s['parts']=parts
def coax(i,f,t,label=None):
    c=dict(id=i,code='J2',plugTo=t,connector='none',conductors=[],**{'from':f})
    if label: c['label']=label
    return c
def link(c,f,o,t,i): return dict(cable=c,**{'from':dict(part=f,lands=[o])},drops=[dict(part=t,lands=[i])])
keep=[c for c in s['cables'] if c['id'] in('GND','PWR','NET')]
for c in keep:
    if c['id']=='GND': c['conductors']=[dict(color='Green',to=[dict(part=x,terminal='GND') for x in('SP','SP2','SP3')])]
cab=[];lines=[]
for k,(d,p,o) in enumerate([('DON','SP','OUT1'),('DON2','SP2','OUT2'),('DON3','SP3','OUT3')],1):
    cab+= [coax(f'DN{k}',d,p,'DN-yy-zz'),coax(f'DN{k}A',p,'AMP')]
    lines+=[link(f'DN{k}',d,'N',p,'ANT'),link(f'DN{k}A',p,'AMP','AMP',o)]
cab+=[coax('IN1','AMP','TAP','IN-yy-zz'),coax('IN2','TAP','DM1'),coax('IN3','TAP','TAP2'),coax('IN4','TAP2','DM2'),coax('IN5','TAP2','TAP3'),coax('IN6','TAP3','DM3'),coax('IN7','TAP3','DM4')]
lines+=[link('IN1','AMP','IN','TAP','IN'),link('IN2','TAP','TAP','DM1','N'),link('IN3','TAP','THRU','TAP2','IN'),link('IN4','TAP2','TAP','DM2','N'),
  link('IN5','TAP2','THRU','TAP3','IN'),link('IN6','TAP3','TAP','DM3','N'),link('IN7','TAP3','THRU','DM4','N')]
lines+=[l for l in s['avLines'] if l['cable'] in('GND','PWR','NET')]
for l in lines:
    if l['cable']=='GND': l['drops']=[dict(part=x,lands=['GND']) for x in('SP','SP2','SP3')]
s['cables']=cab+keep; s['avLines']=lines
s['deviceOrder']=['DON','DON2','DON3','SP','SP2','SP3','AMP','TAP','DM1','TAP2','DM2','TAP3','DM3','DM4']
v=s['context']['views'][0]; v['widthIn']=360
v['parts']=['MST','DON','DON2','DON3','SP','BB','AMP','TGB','TAP','TAP2','TAP3','DM1','DM2','DM3','DM4']
v['at']=dict(MST=30,DON=14,DON2=30,DON3=46,SP=66,BB=120,AMP=128,TGB=106,TAP=180,TAP2=235,TAP3=290,DM1=180,DM2=235,DM3=290,DM4=340)
v['runs']=[dict(r) for r in v['runs'] if r['from'] not in('TAP','SPL')]+[dict(**{'from':'TAP','to':'DM1'}),dict(**{'from':'TAP','to':'TAP2'}),dict(**{'from':'TAP2','to':'DM2'}),dict(**{'from':'TAP2','to':'TAP3'}),dict(**{'from':'TAP3','to':'DM3'}),dict(**{'from':'TAP3','to':'DM4'})]
v['runs'].insert(1,dict(**{'from':'DON2','to':'SP'}));v['runs'].insert(2,dict(**{'from':'DON3','to':'SP'}))
s['notes']['paragraphs'][3]='4. Taps in a chain: each -7 dB tap 859120 feeds its dome on TAP and passes the rest of the run on THRU; the last dome (INT-ANT-12) takes the third tap\'s THRU. Fit a reflector 904407 on each dome.'
s['notes']['paragraphs'][5]='6. Split mode: a donor antenna per band on OUTSIDE 1, 2 and 3 (700, 850, 1700-1900 MHz), each with its own surge protector, on one pole at the new IDF (guide p. 5). The 2024 system (WP-1, WP-2, INT-ANT-1 to 8) stays as it is.'
json.dump(s,open(W+'/m7-woodbury.json','w'),indent=1)
