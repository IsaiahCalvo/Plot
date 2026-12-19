import json,copy,sys
W=sys.argv[1]
base=json.load(open(W+'/v25.json'))
def spk(code,sub,key,prod,size,watts,taps,mount,caption,height,notes,home):
    s=copy.deepcopy(base); s['code']=code; s['subtitle']=sub
    p=s['parts'][0]; p.update(label='Exterior Speaker',keyText=key,productId=prod,size=size,tapWatts=watts,tapText=f'Tap: {watts} W @ 70 V'); p['mount']['heightIn']=height
    s['parts'][1]['mount']['heightIn']=height
    v=s['context']['views'][0]; v['mount']=mount; v['caption']=caption
    s['context']['cableCallout']=['16/2 Exterior Speaker Cable','in existing pathways']
    s['cables'][0].update(code='U8',home=home)
    s['notes']['paragraphs']=[f'1. Set the speaker\'s 70 V tap to {watts} W ({taps}).']+[f'{i+2}. {n}' for i,n in enumerate(notes)]+[f'{len(notes)+2}. Speaker shall be mounted {{SPK}} AFF to center of device, unless otherwise noted.']
    return s
v1=spk('V1','Pole Speaker, 12 in (JBL AWC129)','JBL, 12 in All-Weather Two-Way Coaxial Speaker, 70 V, AWC129, U-Bracket in the Box','JBL AWC129',
  dict(w=15.4,h=22.1,d=14.6),200,'taps 200, 100, 50 or 25 W','pole','Pole Mounted (Bleachers) - Exterior',360,
  ['Two AWC129 share one pole; wire the pair in parallel to one amplifier channel (400 W load).','Fix each U-bracket to the existing pole with stainless steel banding; JBL sells no AWC pole kit.','Aim so audio is heard evenly on the field, in the bleachers and at the concession stand.','Return the removed speakers to the customer.'],
  'To Sound Rack, Amplifier Output (Type V3)')
v1['avLines'][0]['end']='To Paired Speaker (Parallel)'
v2=spk('V2','Press Box Speaker, 15 in (JBL AWC159)','JBL, 15 in All-Weather Two-Way Coaxial Speaker, 70 V, AWC159, U-Bracket in the Box','JBL AWC159',
  dict(w=18.7,h=26.5,d=17.3),300,'taps 300, 150, 75 or 37.5 W','outdoor','Press Box Corner - Exterior',240,
  ['Each AWC159 on its own amplifier channel (300 W load).','Fix the U-bracket to the press box corner structure; customer provides the lift.','Aim so audio is heard evenly on the field, in the bleachers and at the concession stand.','Return the removed speakers to the customer.'],
  'To Sound Rack, Amplifier Output (Type V3)')
v2['avLines'][0].pop('end',None)
json.dump(v1,open(W+'/v1.json','w'),indent=1); json.dump(v2,open(W+'/v2.json','w'),indent=1)

s=json.load(open(W+'/v30.json')); s['code']='V3'; s['subtitle']='Field Sound Rack (Press Box)'
P={p['id']:p for p in s['parts']}
P['RACK'].update(label='Rack',productId='Middle Atlantic ERK-1820',keyText='Middle Atlantic, 18U Enclosed Rack, ERK-1820',size=dict(w=22,h=35,d=20)); P['RACK']['mount']['heightIn']=0; P['RACK']['slot']='backboard'
r=P['RX1']; r.update(label='Wireless Mic System',nameLines=['Dual Wireless Receiver, Mics 1-2','(Shure SLXD24D/SM58)'],keyText='Shure, Dual Digital Wireless System with Two SM58 Handhelds, SLXD24D/SM58',productId='Shure SLXD24D/SM58')
m=P['MIX']; m.update(nameLines=['8-Channel Mixer','(Shure SCM800)'],keyText='Shure, 8-Channel Mic Mixer, SCM800',productId='Shure SCM800',size=dict(w=19,h=1.75,d=10))
d=P['DSP']; d.update(nameLines=['4x4 Audio Processor','(Symetrix Prism 4x4)'],keyText='Symetrix, Prism 4x4 DSP, 80-0200',productId='Symetrix Prism 4x4') if 'nameLines' in d else d.update(keyText='Symetrix, Prism 4x4 DSP, 80-0200',productId='Symetrix Prism 4x4')
a=P['AMP']; a.update(keyText='Crown, 4-Channel 600 W 70 V Amplifier, CDi 4|600',productId='Crown CDi 4|600',size=dict(w=19,h=3.5,d=15))
if 'nameLines' in a: a['nameLines']=['4-Channel Amplifier','(Crown CDi 4|600)']
dr=P['DRW']; dr.update(keyText='Middle Atlantic, 2U Rack Drawer, UD2',productId='Middle Atlantic UD2',size=dict(w=19,h=3.5,d=14))
door=copy.deepcopy(P['EB']); door.update(id='DOR',label='Vented Door',keyText='Middle Atlantic, 18U Vented Front Door, VFD-18',productId='Middle Atlantic VFD-18',size=dict(w=20,h=31.5,d=1))
btr=copy.deepcopy(P['RX1']); btr.update(id='BTR',label='Bluetooth Receiver',nameLines=['Format-A Receiver','(RDL TX-TPR2A)'],keyText='RDL, Format-A Stereo Line Receiver, TX-TPR2A',productId='RDL TX-TPR2A',size=dict(w=3,h=1.6,d=4),
  terminals=[dict(jack='rj45',name='IN',text='FORMAT-A IN',role='audioIn'),dict(name='L',text='LINE L',role='audioOut'),dict(name='R',text='LINE R',role='audioOut'),dict(jack='cord',name='DC',text='24 VDC',role='mains')])
psu=copy.deepcopy(P['EB']); psu.update(id='PSU',kind='powerSupply',label='24 V Supply',keyText='RDL, 24 VDC Power Supply, PS-24AS',productId='RDL PS-24AS',size=dict(w=2,h=3,d=2))
btp=copy.deepcopy(P['EB']); btp.update(id='BTP',label='Bluetooth Wall Plate',keyText='RDL, Bluetooth Wall Plate Audio Input, DB-BT1A (at the announcer desk)',productId='RDL DB-BT1A',size=dict(w=2.8,h=4.5,d=2)); btp.pop('within',None); btp['slot']='wall'; btp['mount']['heightIn']=36
mic=copy.deepcopy(btp); mic.update(id='MIC',label='Desk Mic',keyText='Astatic, Desk Microphone, 878HL-2 (at the announcer desk)',productId='Astatic 878HL-2',size=dict(w=5,h=10,d=6)); mic['mount']['heightIn']=30
keep=['RACK','RX1','MIX','DSP','AMP','PDU','DRW','EB']
s['parts']=[P[k] for k in keep]+[door,btr,psu,btp,mic]
drop={'XC3','XC4','BNC','BNC1','BNC2','M6'}
s['cables']=[c for c in s['cables'] if c['id'] not in drop]
s['avLines']=[l for l in s['avLines'] if l['cable'] not in drop]
homes={'SA':('SPK-yy-01','To Pole Speakers S1 and S2 in Parallel, Channel A (Type V1)'),'SB':('SPK-yy-02','To Press Box Speaker S3, Channel B (Type V2)'),'SC':('SPK-yy-03','To Press Box Speaker S4, Channel C (Type V2)'),'SD':('SPK-yy-04','To Pole Speakers S5 and S6 in Parallel, Channel D (Type V1)')}
for c in s['cables']:
    if c['id'] in homes: c['code']='U8'; c['label'],c['home']=homes[c['id']]
    if c['id']=='M5': c['home']='From Announcer Desk Mic, Astatic 878HL-2'; c['label']='MIC-xx-y1'
    if c['id']=='ML': c.update(code='A1',label='BT-xx-y1',home='From Bluetooth Wall Plate DB-BT1A at the Announcer Desk (Format-A, not Ethernet)')
s['cables'].append(dict(id='BTC',code='',tickText='RCA Cords (2)',**{'from':'BTR'},plugTo='MIX',inRack=True,conductors=[]))
s['cables'].append(dict(id='BTP24',code='',tickText='24 VDC Cord',**{'from':'PSU'},plugTo='BTR',inRack=True,conductors=[]))
for l in s['avLines']:
    if l['cable']=='ML': l['drops']=[dict(part='BTR',lands=['IN'])]
s['avLines']+= [dict(cable='BTC',**{'from':dict(part='BTR',lands=['L','R'])},drops=[dict(part='MIX',lands=['ST+','ST-'])]),
                dict(cable='BTP24',**{'from':dict(part='PSU',lands=[])},drops=[dict(part='BTR',lands=['DC'])])]
v=s['context']['views'][0]; v['caption']='Field Sound Rack (18U, Press Box) - Front Elevation, Door Removed'; v['parts']=['RACK']
v['layout']=[[dict(part='RX1',words='SLXD4D (Mics 1-2)',w=15.5,h=1.75)],[dict(part='EB',words='EB-1 Blank',w=19,h=1.75)],[dict(part='MIX',words='SCM800',w=19,h=1.75)],
 [dict(part='DSP',words='Prism 4x4',w=19,h=1.75)],[dict(part='BTR',words='TX-TPR2A on Shelf',w=19,h=1.75)],[dict(words='EB-1 Blank',w=19,h=1.75)],
 [dict(part='AMP',words='CDi 4|600',w=19,h=3.5)],[dict(words='EB-1 Blank',w=19,h=1.75)],[dict(part='DRW',words='UD2 Drawer',w=19,h=3.5)],[dict(part='PDU',words='Power Distribution',w=19,h=1.75)]]
s['deviceOrder']=['RX1','MIC','BTP','BTR','PSU','MIX','DSP','AMP']
s['operation']=dict(heading='Field Sound',paragraphs=['Two wireless SM58s, the announcer desk mic and the Bluetooth plate mix on the SCM800. The Prism 4x4 sets level, EQ and delay for each of four Crown CDi 4|600 channels: A the west pole pair, B and C the press box speakers, D the east pole pair.'])
s['notes']['paragraphs']=[
 '1. Crown CDi 4|600 in 70 V mode. Channel A: S1 and S2 (AWC129 at 200 W) in parallel, 400 W. Channel B: S3, channel C: S4 (AWC159 at 300 W each). Channel D: S5 and S6 in parallel, 400 W.',
 '2. SLXD24D receiver antennas on the receiver front; choose the RF band before ordering.',
 '3. Desk mic on mixer input 5. Bluetooth wall plate at the announcer desk on a CATx Format-A run to the TX-TPR2A in the rack, its output on the mixer\'s stereo input; RDL PS-24AS powers the pair.',
 '4. Rack in the press box after cable tracing and customer approval; existing speaker cables may run back to the electrical equipment room.',
 '5. Customer provides 120 V power at the press box. Label all wiring and record the system settings; four hours of staff training.']
json.dump(s,open(W+'/v3.json','w'),indent=1)
