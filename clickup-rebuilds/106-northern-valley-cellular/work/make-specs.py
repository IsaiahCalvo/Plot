# Typicals for the Northern Valley district: head ends M1 (4330 kit), M2 (4300 kit), M3 (1300 kit), each with 3 donors
# on one pole and its inside ports going out as home runs; domes M4 (with -7 dB tap) and M5 (end of run); M6 gym panel.
import json,copy,sys
W=sys.argv[1]; src=json.load(open(sys.argv[2]))   # Woodbury's rewired M7 (job 103)
P={p['id']:copy.deepcopy(p) for p in src['parts']}
cab={c['id']:c for c in src['cables']}
def coax(i,f,t=None,label=None,home=None):
    c=dict(id=i,code='J2',connector='none',conductors=[],**{'from':f})
    if t: c['plugTo']=t
    if label: c['label']=label
    if home: c['home']=home
    return c
def link(c,f,o,t,i): return dict(cable=c,**{'from':dict(part=f,lands=[o])},drops=[dict(part=t,lands=[i])])
def head(code,kit,model,ports,title):
    s=copy.deepcopy(src); s['code']=code; s['subtitle']=title; s['leadPart']='AMP'
    amp=copy.deepcopy(P['AMP']); amp['keyText']=f'WilsonPro, {model} Wall-Mount Kit, {kit}'; amp['productId']=f'WilsonPro {model}'
    outs=[t for t in amp['terminals'] if t['name'].startswith('OUT')]; rest=[t for t in amp['terminals'] if t['name'] in('ETH','AC')]
    ins=[dict(name=f'IN{i}',text=f'INSIDE {i}',jack='n',role='data') for i in range(1,ports+1)]
    amp['terminals']=outs+ins+rest
    parts=[P['DON'],copy.deepcopy(P['DON']),copy.deepcopy(P['DON']),P['MST'],P['SP'],copy.deepcopy(P['SP']),copy.deepcopy(P['SP']),amp,P['BB'],P['TGB']]
    parts[1]['id']='DON2';parts[2]['id']='DON3';parts[5]['id']='SP2';parts[6]['id']='SP3'
    for p in (parts[1],parts[2]): p['keyAs']='DON'
    for p in (parts[5],parts[6]): p['keyAs']='SP'
    s['parts']=parts
    cables=[];lines=[]
    for k,(d,p,o) in enumerate([('DON','SP','OUT1'),('DON2','SP2','OUT2'),('DON3','SP3','OUT3')],1):
        cables+=[coax(f'DN{k}',d,p,'DN-yy-zz'),coax(f'DN{k}A',p,'AMP')]; lines+=[link(f'DN{k}',d,'N',p,'ANT'),link(f'DN{k}A',p,'AMP','AMP',o)]
    for i in range(1,ports+1):
        cables.append(coax(f'IN{i}','AMP',label='IN-yy-zz',home=f'To Dome Run {i} (Types M4, M5, M6; see plan)'))
        lines.append(dict(cable=f'IN{i}',**{'from':dict(part='AMP',lands=[f'IN{i}'])},drops=[]))
    for c in ('GND','PWR','NET'): cables.append(copy.deepcopy(cab[c]))
    lines+= [copy.deepcopy(l) for l in src['avLines'] if l['cable'] in('GND','PWR','NET')]
    s['cables']=cables; s['avLines']=lines
    s['deviceOrder']=['DON','DON2','DON3','SP','SP2','SP3','AMP']
    v=s['context']['views'][0]; v['widthIn']=220
    v['parts']=['MST','DON','DON2','DON3','SP','BB','AMP','TGB']
    v['at']={k:v['at'][k] for k in v['parts']}
    v['runs']=[r for r in v['runs'] if r['from'] in('DON','DON2','DON3','SP','MST')]
    v['runs'].append({'from':'AMP','to':'AMP','words':[f'J2 to {ports} dome run{"s" if ports>1 else ""}']}) if False else None
    s['notes']['paragraphs']=[
      s['notes']['paragraphs'][0],s['notes']['paragraphs'][1],
      '3. Coax J2: CommScope AL4RPV-50 1/2 in heliax, N connectors (L4TMN-PSA), hand tight on the amplifier. Keep every dome 6 ft from where people stand.',
      f'4. Each INSIDE port starts one dome run on the plan: -7 dB taps 859120 (Type M4) feed the domes along the run and the run ends on a dome or a gym panel (Types M5, M6).' if ports>1 else '4. The INSIDE port starts the dome run on the plan: -7 dB taps 859120 (Type M4) along the run, ending on a dome (Type M5).',
      '5. Plug the amplifier\'s power supply into the 1500VA UPS (LENSUPS1500a on its wall shelf). Its LTE modem reaches WilsonPro Cloud; the CAT6 is optional.',
      '6. Split mode: three donors per amplifier (700, 850, 1700-1900 MHz) on one pole and non-penetrating roof mount, each with its own surge protector. Commercial Verizon / AT&T / T-Mobile only: not FirstNet / ERCES.']
    return s
json.dump(head('M1','462075','Enterprise 4330',4,'Cellular Booster Head End, WilsonPro 4330'),open(W+'/m1.json','w'),indent=1)
json.dump(head('M2','460152','Enterprise 4300',4,'Cellular Booster Head End, WilsonPro 4300'),open(W+'/m2.json','w'),indent=1)
json.dump(head('M3','460149','Enterprise 1300',1,'Cellular Booster Head End, WilsonPro 1300'),open(W+'/m3.json','w'),indent=1)
# Dome with tap, dome at run end, gym wall panel.
def ant(code,title,part,tap):
    s={'code':code,'title':f'Miscellaneous Type {code} Detail','subtitle':title,'font':'arial','leadPart':'DM1',
       'context':copy.deepcopy(src['context']),'labelLegend':src['labelLegend']}
    v=s['context']['views'][0]; v.update(caption='Ceiling Section - '+title,widthIn=96,roofIn=132)
    dm=copy.deepcopy(P['DM1']); dm.pop('keyAs',None)
    if part=='panel':
        dm.update(label='Wall Panel Antenna',keyText='WilsonPro, Wall Mount Panel Antenna, 600-4000 MHz, 50 Ohm, 311243',productId='WilsonPro 311243',slot='wall',size=dict(w=7.6,h=7.6,d=2)); dm['mount']={'heightIn':180,'ref':'floor'}
    else: dm['keyText']='WilsonPro, 4G Dome Antenna, Indoor, 50 Ohm, 304412'
    parts=[dm]; cables=[]; lines=[]
    if tap:
        t=copy.deepcopy(P['TAP']); t.pop('keyAs',None); parts.insert(0,t)
        cables=[coax('IN','TAP',label='IN-yy-zz',home='From Amplifier INSIDE Port or the Run\'s Last Tap'),coax('DROP','TAP','DM1'),coax('THRU','TAP',label='IN-yy-zz',home='To Next Dome on the Run (Types M4, M5, M6)')]
        lines=[dict(cable='IN',drops=[dict(part='TAP',lands=['IN'])]),link('DROP','TAP','TAP','DM1','N'),dict(cable='THRU',**{'from':dict(part='TAP',lands=['THRU'])},drops=[])]
        v['parts']=['TAP','DM1']; v['at']={'TAP':30,'DM1':60}; v['runs']=[{'from':'TAP','to':'DM1','words':['J2']}]
    else:
        cables=[coax('IN','DM1',label='IN-yy-zz',home='From the Run\'s Last Tap THRU')]
        lines=[dict(cable='IN',drops=[dict(part='DM1',lands=['N'])])]
        v['parts']=['DM1']; v['at']={'DM1':48}; v['runs']=[]
    v.pop('dims',None)
    s['parts']=parts; s['cables']=cables; s['avLines']=lines; s['deviceOrder']=[p['id'] for p in parts]
    s['notes']={'heading':'Notes:','paragraphs':[
      '1. Coax J2: 1/2 in heliax, N connectors; a 2 ft Wilson-400 jumper (952302) between the tap and the antenna.' if tap else '1. Coax J2: 1/2 in heliax, N connectors.',
      ('2. -7 dB tap 859120 above the ceiling: TAP to this antenna, THRU on down the run.' if tap else '2. Last antenna on its run: no tap.'),
      ('3. Panel on the gym wall at 15 ft, aimed across the floor.' if part=='panel' else '3. Dome through the ceiling tile at the plan spot, 6 ft from where people stand.')]}
    return s
json.dump(ant('M4','Dome Antenna with -7 dB Tap','dome',True),open(W+'/m4.json','w'),indent=1)
json.dump(ant('M5','Dome Antenna, End of Run','dome',False),open(W+'/m5.json','w'),indent=1)
json.dump(ant('M6','Gym Wall Panel Antenna, End of Run','panel',False),open(W+'/m6.json','w'),indent=1)
