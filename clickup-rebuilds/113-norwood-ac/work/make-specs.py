# Job Typicals for Norwood: A1 existing door rehomed, A2 ADA operator door, A3 rim strike door, C1 NDEB, C2 AD400-993S, C3 AD400-993M, M1 GWE hub, M2 PIM hub (both Verkada ACCX on AC12 RS-485).
import json, copy
L=lambda f:json.load(open(f))
a8=L('a8.json')
def door(code,sub):
    s=copy.deepcopy(a8); s['code']=code; s['title']=f'Door Type {code} Layout and Wiring'; s['subtitle']=sub; return s
# A1: existing door, all hardware and wiring reused, new AC42 port
a1=door('A1','Existing Door Rehomed to a New Verkada AC42')
for p in a1['parts']:
    p['byOthers']=True
    if p['id']=='CR': p['keyText']='Existing card reader (reuse; rewire to the new AC42 reader port)'; p['productId']='Existing reader'
    if p['id']=='DC': p['keyText']='Existing door contact (reuse)'; p['productId']='Existing door contact'
    if p['id']=='ES': p['keyText']='Existing electric lock or strike (reuse)'; p['productId']='Existing lock'
for c in a1['cables']: c['code']={'L1':'XL1','L3':'XL3','L4':'XL4'}[c['code']]; c['id']=c['code']
a1['notes']['paragraphs']=['Existing Door: the incumbent panel is removed. Land the existing reader, contact and lock wiring on the new Verkada AC42 in the same closet; reuse the hardware and wiring.','Verkada Controller Terminations (AC42): reader White A, Green B, Red +, Black -. Contact Red DPI, Black GND (DPI). Lock Red NO, Black COM.','Test every existing device after the cutover; report any failed device before replacing it.']
# A2: ADA operator door: AD34, existing strike, 2 armored contacts, operator signal through the AC42
a2=door('A2','Verkada AD34 Reader, Existing Strike and ADA Operator, Pair Contacts')
for p in a2['parts']:
    if p['id']=='DC': p.update(productId='GRI 4460A',keyText='GRI, Mini Surface Mount Armored Door Contact, Closed Loop, 4460A (one per leaf)',qty=2)
    if p['id']=='ES': p.update(byOthers=True,productId='Existing strike',keyText='Existing electrified strike on the frame (reuse)')
a2['parts'].append({"id":"OP","kind":"other","label":"ADA Operator","productId":"Existing ADA operator","keyText":"Existing ADA door operator and push buttons, request-to-open signal intercepted by the AC42 (reuse)","byOthers":True,"terminals":[{"name":"ACT","text":"Activate","role":"signal"},{"name":"COM","text":"COM","role":"signal"}],"mount":{"heightIn":84,"ref":"floor"},"face":"both","slot":"head","size":{"w":24,"h":6,"d":6}})
a2['cables'].append({"id":"L3B","code":"L3","label":"OP-D-xx-yy","home":"To Access Control Panel (Aux Relay)","homeTerminals":{"Red":"NO","Black":"COM"},"conductors":[{"color":"Red","to":[{"part":"OP","terminal":"ACT"}]},{"color":"Black","to":[{"part":"OP","terminal":"COM"}]}]})
a2['notes']['paragraphs']=['Ingress: A valid card read on the AD34 releases the strike and passes the push-button request to the ADA operator. With no valid card the operator signal never reaches the operator and the door stays locked.','Egress: Free egress by mechanical hardware; inside push button opens the door.','Manual bypass key works at all times.','Verkada Controller Terminations (AC42): L1 White A, Green B, Red +, Black -. L3 Red DPI, Black GND (DPI), one contact per leaf in series. L4 Red NO, Black COM. Operator pair on the AC42 aux relay.']
# A3: rim latch electrified with an HES 1500C rim strike on the pinned leaf
a3=door('A3','Verkada AD34 Reader, HES 1500C Rim Strike, Pair Contacts')
for p in a3['parts']:
    if p['id']=='DC': p.update(productId='GRI 4460A',keyText='GRI, Mini Surface Mount Armored Door Contact, Closed Loop, 4460A (one per leaf)',qty=2)
    if p['id']=='ES': p.update(byOthers=False,productId='HES 1500C-630',keyText='HES, Surface Mount Rim Strike, 12/24 VDC, Fail Secure, 1500C-630, armored pigtail frame to latch')
# Wireless
c1=L('sa-C1.json'); c1['parts']=[p for p in c1['parts'] if p['id']=='LK']
c1['parts'][0]['keyText']='Schlage, NDEB Wireless Cylindrical Lock, Card Reader, REX and DPS built in, 4 AA Batteries, NDEBJD-RHO-626-13-247-47267101'
c1['subtitle']='Schlage NDEB Wireless Lock on a Verkada ENGAGE Hub'
c1['notes']['paragraphs'][0]='Ingress: The lock reads the card and sends it by radio to its hub (Verkada ACCX-HUB-GWE, Type M1), which passes it to the Verkada AC12 over RS-485. A valid card unlocks the outside lever.'
c2=L('sa-C2.json'); c2['subtitle']='Schlage AD-400-993S Wireless Exit Trim on a Verkada PIM Hub'
c2['parts'][1]['keyText']='Schlage, AD-400 Wireless Exit Trim for SVR Exit Device, Card Reader, REX and DPS, AD-400-993S-50-MT-RHO-626-J-RHR-4B'
c2['notes']['paragraphs'][0]='Ingress: The trim reads the card and sends it by radio to its hub (Verkada ACCX-HUB-PIM, Type M2), which passes it to the Verkada AC12 over RS-485. A valid card unlocks the outside trim.'
c3=copy.deepcopy(c2); c3['code']='C3'; c3['title']='Door Type C3 Layout and Wiring'; c3['subtitle']='Schlage AD-400-993M Wireless Mortise Exit Trim on a Verkada PIM Hub'
c3['parts'][1]['productId']='Schlage AD-400-993M-50-MT'; c3['parts'][1]['keyText']='Schlage, AD-400 Wireless Exit Trim for Mortise Exit Device, Card Reader, REX and DPS, AD-400-993M-50-MT-RHO-626-J-RHR-4B'
m1=L('sa-M1.json'); g=m1['parts'][0]; g['productId']='Verkada ACCX-HUB-GWE'; g['label']='Wireless Lock Hub (ENGAGE)'; g['keyText']='Verkada, Wireless Lock Hub for Allegion / Schlage ENGAGE Locks (GWE), RS-485 to a Verkada AC12, 12 VDC, ACCX-HUB-GWE'
m1['subtitle']='Verkada ENGAGE Wireless Lock Hub on a Verkada AC12'
m1['notes']['paragraphs'][0]='1. Panel Terminations: L6 White A and Green B to the Verkada AC12 RS-485 hub bus; every hub on the AC12 chains onto that one bus. Red + and Black - to 12 VDC from the AL175UL power supply in the closet.'
m2=copy.deepcopy(m1); m2['code']='M2'; m2['title']='Miscellaneous Type M2 Detail'; m2['subtitle']='Verkada PIM Wireless Lock Hub on a Verkada AC12'
g=m2['parts'][0]; g['productId']='Verkada ACCX-HUB-PIM'; g['label']='Wireless Lock Hub (PIM)'; g['keyText']='Verkada, Wireless Lock Hub for Allegion / Schlage AD Locks (PIM400), RS-485 to a Verkada AC12, 12 VDC, ACCX-HUB-PIM'
m2['cables'][0]['label']='PIM-xx-yy'
for s in (a1,a2,a3,c1,c2,c3,m1,m2): json.dump(s,open(f"t-{s['code'].lower()}.json",'w'),indent=1)
print('ok')
