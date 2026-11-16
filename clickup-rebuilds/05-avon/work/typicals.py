import json,copy,sys
S=sys.argv[1]; W=sys.argv[2]
c1=json.load(open(S+'/C1.json')); m4=json.load(open(S+'/M4.json'))
def door(code, lk_key, lk_pid, notes, dps_key):
    t=copy.deepcopy(c1); t['code']=code; t['title']=f'Door Type {code} Layout and Wiring'
    for p in t['parts']:
        if p['id']=='LK': p['keyText']=lk_key; p['productId']=lk_pid
        if p['id']=='DPS': p['keyText']=dps_key; p['productId']='Schlage LE integrated door position switch'
    t['notes']['paragraphs']=notes; return t
gw="Engage gateway (GWE, Type M5)"
common=[
 "No Cable: The lock runs on four AA batteries (up to 2 years) and talks to its gateway by Bluetooth Low Energy. Pull no cable to the door (LE data sheet 111389).",
 "Gateway: Keep the lock within 30 ft of its ENGAGE gateway (GWE, Type M5) in a typical building, on the same floor. Test the spot with the ENGAGE Test Kit (TKE2) before you mount the gateway (LE data sheet 111389).",
 "Cylinder: The lock comes less cylinder. The School removes its existing core and puts it back in the new lock. Keep every core.",
 "Batteries: The lock reports battery status to Verkada Command, so staff see a low battery before it runs out.",
]
c3=door('C3',"Schlage, LE Wireless Mortise Lock (ENGAGE), Multi-Technology Reader, REX and Door Position Switch, 4 AA Batteries, LEBMS-GRW-L-17-626-A-RH-10-136, less cylinder",
 "Schlage LEBMS-GRW-L-17-626", [
 "Ingress: The lock reads the card and sends it by Bluetooth to its ENGAGE gateway (GWE, Type M5), which passes it to the Verkada AC12 over RS-485. A valid card unlocks the outside lever.",
 "Egress: Free egress at all times by the inside lever. The lock's built-in REX switch and door position switch report through the gateway.",
 "Fire Alarm Condition: Battery lock, no wire to cut. It stays as it is; the inside lever always lets people out. A lockdown from Verkada Command locks every door.",
 ]+common, "Door Position Switch, built into the LE lock")
c4=door('C4',"Schlage, LE Wireless Mortise Lock with Deadbolt (ENGAGE), Multi-Technology Reader, REX and Door Position Switch, 4 AA Batteries, LEBMD-GRW-L-17-626-A-RH-10-072, less cylinder",
 "Schlage LEBMD-GRW-L-17-626", [
 "Ingress: The lock reads the card and sends it by Bluetooth to its ENGAGE gateway (GWE, Type M5), which passes it to the Verkada AC12 over RS-485. A valid card unlocks the outside lever. The deadbolt locks the room from inside for privacy.",
 "Egress: Free egress at all times: the inside lever pulls back the latch and the deadbolt together. The lock reports deadbolt position, REX and door position through the gateway.",
 "Fire Alarm Condition: Battery lock, no wire to cut. It stays as it is; the inside lever always lets people out.",
 "Door Prep: The deadbolt (MD) lock needs an extra frame prep for its door position switch (LE data sheet 111389, note 3).",
 ]+common, "Door Position Switch, built into the LE lock (MD needs extra frame prep)")
# C5: pair of doors, AD-400 exit trim on Von Duprin 9827 SVR on the active leaf
c5=copy.deepcopy(c1); c5['code']='C5'; c5['title']='Door Type C5 Layout and Wiring'
c5['context'].update({'opening':'pair','widthIn':72})
parts=[]
for p in c5['parts']:
    p=copy.deepcopy(p); p['leaf']='active'
    if p['id']=='LK':
        p.update(label='Wireless Exit Trim', keyText="Schlage, AD-400 Wireless Exit Trim for Von Duprin, Multi-Technology Reader, 4 AA Batteries (6 VDC), AD-400-993S-50-MT-SPA-626, less cylinder", productId="Schlage AD-400-993S-50-MT")
    if p['id']=='DPS': p['keyText']='Door Position Switch, AD-400 option DPS, active leaf'
    parts.append(p)
parts.append({"id":"EX","kind":"exitDevice","label":"Exit Device w/ REX Switch","nameLines":["Exit Device w/","REX Switch"],
 "keyText":"Von Duprin 9827-EO-F Surface Vertical Rod Exit Device, Fire Rated, US26D, with RX-LC Low-Current REX Switch",
 "productId":"Von Duprin 9827-EO-F with RX-LC","size":{"w":33,"h":3,"d":3},"mount":{"heightIn":40,"ref":"floor"},
 "slot":"latchEdge","face":"exit","leaf":"active","terminals":[]})
c5['parts']=parts
c5['notes']['paragraphs']=[
 "Ingress: The trim reads the card and sends it by radio to its gateway (PIM400-485, Type M4), which passes it to the Verkada AC12 over RS-485. A valid card frees the outside lever.",
 "Egress: Free mechanical egress at all times by the push bar, with or without power or the access system. The RX-LC switch in the bar tells the trim the bar was pushed (REX).",
 "Fire Alarm Condition: Fire rated device, latches on every close. Battery trim, no wire to cut.",
 "Active Leaf Only: Replace the exit device on the active leaf with the Von Duprin 9827 and fit the AD-400 trim to it. The inactive leaf keeps its existing exit device.",
 "No Cable: The trim runs on four AA batteries and talks to its PIM by 900 MHz radio. Keep it within 200 ft of its PIM400-485 through normal walls, on the same floor (AD-400 guide pp.8, 14).",
 "Cylinder: The trim comes less cylinder. The School removes its existing core and puts it back. Keep every core.",
]
# M5: ENGAGE gateway GWE on the Verkada AC12
m5=copy.deepcopy(m4); m5['code']='M5'; m5['title']='Miscellaneous Type M5 Detail'
m5['context']['views'][0]['caption']='ENGAGE Gateway - Wall Elevation'
p=m5['parts'][0]
p.update(label='ENGAGE Gateway', keyText="Schlage, ENGAGE Gateway, RS-485 (RSI) Mode, 12/24 VDC 250 mA, GWE (Verkada ACCX-HUB-GWE)", productId="Schlage GWE")
p['terminals']=[{"name":"+","text":"POWER +","role":"power~"},{"name":"-","text":"POWER -","role":"power~"},
 {"blockStart":True,"name":"Rx -","role":"signal"},{"name":"Tx -","role":"signal"},{"name":"Rx +","role":"signal"},{"name":"Tx +","role":"signal"},{"name":"GND","role":"signal"}]
p.pop('stencil',None)
cb=m5['cables'][0]; cb['label']='GW-xx-yy'
cmap={'TDA-':'Tx -','RDB+':'Rx +','+':'+','-':'-'}
for c in cb['conductors']:
    for t in c['to']: t['terminal']=cmap[t['terminal']]
m5['avLines'][0]['drops'][0]['lands']=[cmap[x] for x in m5['avLines'][0]['drops'][0]['lands']]
m5['labelLegend']=["Cable Label:","xx-Floor Number","yy-Gateway Number"]
m5['notes']['paragraphs']=[
 "1. Verkada AC12 Terminations (Reader 1): L6 White A, Green B, Red +, Black −. Do not mix ENGAGE (GWE) and AD (PIM) gateways on one AC12.",
 "2. Mount the gateway on the ceiling or high on the wall with its antenna upright, at least 1 in from any metal, never on a metal surface. Bring the wires in through the top hole of its mounting plate (GWE guide pp.4-5).",
 "3. Each lock it serves (Types C3 and C4) stays within 30 ft and on the same floor (LE data sheet). Chain up to four gateways on one RS-485 run back to their AC12.",
 "4. 2-wire RS-485: fit both 2|4 wire jumpers. Data on shielded twisted pair; land the shield at the AC12 only (GWE guide pp.8-10).",
 "5. The gateway draws 250 mA at 12 or 24 VDC, not polarized, from the AL600 in the MDF on the same cable. Use one power option only: no PoE and no plug-in adapter (GWE guide pp.6, 9).",
]
for c,t in [('C3',c3),('C4',c4),('C5',c5),('M5',m5)]: json.dump(t,open(f'{W}/{c}.json','w'),indent=1)
