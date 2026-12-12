import json, copy
SRC='../../107-new-hanover-pa-headend/work/'
v17=json.load(open(SRC+'v17-existing-rack.json')); v18=json.load(open(SRC+'v18-a4120.json'))
# Head end: no paging switch or ATA (the school's PoE switch, by others), bell controller on E7010 IN1.
h=copy.deepcopy(v17)
h['parts']=[p for p in h['parts'] if p['id'] not in ('SW','ATA')]
for p in h['parts']:
    if p['id']=='MIC': p['label']='Office Paging Microphone'; p['nameLines']=['Paging Microphone','(Bogen DDU250, Main Office)']
    if p['id']=='UPS': p['keyText']='1500 VA UPS on a Wall Shelf'
h['parts'].append({"id":"BELL","kind":"other","label":"Bell Controller","nameLines":["Wall Mount Bell Controller","(ASAPLING)"],"keyText":"Wall Mount Bell Controller, ASAPLING","productId":"ASAPLING","size":{"w":10,"h":8,"d":3},"mount":{"heightIn":60,"ref":"floor"},"slot":"backboard","face":"both","terminals":[{"strip":"RELAY","name":"NO","text":"NO","role":"signal"},{"name":"C","text":"C","role":"signal"}],"byOthers":False})
h['deviceOrder']=['CTRL','PRE','IO','BELL']
h['subtitle']='Nyquist Paging Head End in Existing Rack'
lay=h['context']['views'][0]['layout']
h['context']['views'][0]['layout']=[[{'part':'CTRL','words':'NQ-SYSCTRL','w':8.5,'h':1.75},{'part':'PRE','words':'NQ-P0100','w':8.5,'h':1.75}],[{'part':'IO','words':'NQ-E7010','w':8.5,'h':1.75}],[{'words':'1U Vent Panel','w':19,'h':1.75}],[{'words':'NQ-A4060-G2 / A4120-G2 Amplifiers (Types V2 to V4)','w':19,'h':3.5}],[{'part':'UPS','words':'1500 VA UPS','w':17,'h':3.5}]]
net=lambda i,p:{'id':i,'code':'','tickText':'CAT6 Patch Cord','home':'To School PoE Switch (By Others)','plugTo':p,'inRack':True,'conductors':[]}
h['cables']=[net('N1','CTRL'),net('N2','PRE'),net('N3','IO'),
  {'id':'BL','code':'U3','label':'PA-yy-zz','home':'From Bell Controller','conductors':[{'color':'Red','to':[{'part':'IO','terminal':'IN1'}]},{'color':'Black','to':[{'part':'IO','terminal':'ING'}]}]},
  {'id':'MC','code':'U4','label':'PA-yy-MIC','home':'From Office Microphone','conductors':[{'color':'Red','to':[]},{'color':'Black','to':[]}]}]
h['avLines']=[{'cable':'N1','drops':[{'part':'CTRL','lands':['ETH']}]},{'cable':'N2','drops':[{'part':'PRE','lands':['ETH']}]},{'cable':'N3','drops':[{'part':'IO','lands':['ETH']}]},
  {'cable':'BL','from':{'part':'BELL','lands':['NO','C']},'drops':[{'part':'IO','lands':['IN1','ING']}]},{'cable':'MC','drops':[{'part':'PRE','lands':['MIC1']}]}]
h['operation']={'heading':'Paging Head End','paragraphs':['Nyquist C4000 replaces the old paging head end. It runs one-way pages, bells and emergency messages on the existing 70 V speaker wiring. The office microphone pages on mixer channel 1. The wall bell controller closes E7010 input 1 for the bell schedule. Classroom-to-office calls move to the existing phones.']}
h['notes']={'heading':'Notes:','paragraphs':['1. C4000 Bundle-1 with 3-year extended software updates.','2. Amplifiers are Types V2 to V4 in this rack; each output feeds one existing 70 V zone.','3. Every Nyquist part patches to the school PoE switch (by others).','4. Mount the new gear on EDC rack shelves. Plug every line cord into the UPS on its wall shelf.','5. Keep speaker lines out of any cable or sheath with phone or data pairs.']}
json.dump(h,open('v17.json','w'),indent=1)
def amp(code,model,watts,lines):
    a=copy.deepcopy(v18); a['code']=code; a['title']=f'Paging Type {code} Detail'
    A=a['parts'][0]; A['productId']=f'Bogen {model}'; A['nameLines']=[f'Nyquist Amplifier, 4 x {watts} W',f'(Bogen {model})']
    A['keyText']=f'Bogen, Nyquist 4-Channel Amplifier, 4 x {watts} W (Bridged 2 x {2*watts} W), 120 VAC, {model}'
    a['context']['views'][0]['layout'][1][0]['words']=model
    a['cables'][0]['home']='To School PoE Switch (By Others)'
    if lines==2:
        A['terminals']=[t for t in A['terminals'] if t['name'] not in ('CH3+','CH3-')]
        for t in A['terminals']:
            if t['name']=='CH2+': t['text']='CH 3+4 +'
            if t['name']=='CH2-': t['text']='CH 3+4 −'
        a['cables']=[c for c in a['cables'] if c['id']!='Z3']; a['avLines']=[l for l in a['avLines'] if l['cable']!='Z3']
    a['notes']['paragraphs'][1]=a['notes']['paragraphs'][1].replace('25 V','70 V')
    a['notes']['paragraphs'][0]='1. The Nyquist system controller (Type V1) finds the amplifier on the network; one CAT6 patch to the school PoE switch carries its audio and control.'
    json.dump(a,open(f'{code.lower()}.json','w'),indent=1)
amp('V18','NQ-A4060-G2',60,3); amp('V19','NQ-A4060-G2',60,2); amp('V20','NQ-A4120-G2',120,2)
print('ok')
