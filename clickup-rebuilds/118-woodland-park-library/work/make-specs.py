# Woodland Park Library: A1 main entrance AD34 + existing Norton 6001 operator / SARGENT 55/56; C1 NDEB (GWE); C2 AD-400-993S + new Von Duprin 9827 (PIM); C3 AD-400-993R-LRX + ACSI K-103 (PIM); M1 GWE hub, M2 PIM hub (Verkada ACCX on the AC12 RS-485). From job 113's specs.
import json, copy
L=lambda f:json.load(open(f))
a=L('t-a2.json'); a['code']='A1'; a['title']='Door Type A1 Layout and Wiring'
a['subtitle']='Verkada AD34 Reader on an Existing Norton 6001 Operator and SARGENT 55/56 Latch Retraction'
for p in a['parts']:
    if p['id']=='DC': p.update(productId='Existing Norton closed-position relay',byOthers=True,keyText='Existing Norton 6001 Closed Position relay (door position to the AC12 DPI)'); p.pop('qty',None)
    if p['id']=='ES': p.update(productId='Existing SARGENT 56 latch retraction',keyText='Existing SARGENT 55/56 exit hardware with electric latch retraction, powered by the existing Norton / AQL equipment (reuse)')
    if p['id']=='OP': p.update(keyText='Existing Norton 6001 operator and both push buttons (keep the push buttons local to the operator)')
a['notes']['paragraphs']=['Ingress: A valid card on the AD34 closes the AC12 dry door relay to the Norton Access Control input (Input 4). The Norton retracts the SARGENT 56 latch, then opens the door.','Egress: Free egress by the SARGENT 55 rail; its rail contact reports REX to the AC12.','The AC12 does not power the latch retraction: the existing Norton / AQL equipment does.','Composite cable: 22/6 reader, 22/2 Norton Closed Position relay to AC12 DPI, 22/4 SARGENT 55 rail contact to AC12 REX, 18/4 AC12 dry relay to Norton Access Control.','Norton programming: Input 1 = Activation 1, Input 3 = AC Activate, Input 4 = Access Control. Confirm the latch retracts before opening and relatches after closing (Norton 80-9360-1043-020 Rev 5, p. 18).']
c1=L('t-c1.json'); c1['parts'][0]['keyText']='Schlage, NDEB Wireless Cylindrical Lock, RH, SFIC prep, NDEB.B.SPA.626.13-247.47267101.K510-066'
c1['parts'][0]['qty']=1
c2=L('t-c2.json'); lk=c2['parts'][1]
lk.update(productId='Schlage AD-400-993S-50-MT',keyText='Schlage, AD-400 Wireless Exit Trim for Surface Vertical Rod, RHR, AD-400-993S-50-MT-SPA-626-B-RHR-4B-134')
c2['parts'].append({"id":"XD","kind":"exitDevice","label":"Exit Device","productId":"Von Duprin 9827","keyText":"Von Duprin, 9827 Surface Vertical Rod Exit Device, LBR, with 050281 RX-LC wired to the AD-400 RTX, 9827-EO-US26D-3'-LBR-299-US19-LBS-PBT=US32D-SNB-WD-HMF","byOthers":False,"terminals":[],"mount":{"heightIn":40,"ref":"floor"},"face":"both","slot":"door","size":{"w":36,"h":3,"d":3}})
c2['subtitle']='Schlage AD-400-993S Wireless Exit Trim on a New Von Duprin 9827, Verkada PIM Hub'
c3=L('t-c3.json'); lk=c3['parts'][1]
lk.update(productId='Schlage AD-400-993R-50-MT',keyText='Schlage, AD-400 Wireless Exit Trim for Rim Exit Device, RHR, LRX, AD-400-993R-50-MT-SPA-626-B-RHR-4B-134-LRX')
c3['parts'].append({"id":"RX","kind":"rex","label":"REX Switch Kit","productId":"ACSI K-103","keyText":"ACSI, K-103 REX Switch Kit for the existing SARGENT 8810 (80 Series) rim device, wired to the AD-400 RTX","byOthers":False,"terminals":[],"mount":{"heightIn":40,"ref":"floor"},"face":"both","slot":"door","size":{"w":3,"h":1,"d":1}})
c3['subtitle']='Schlage AD-400-993R Wireless Rim Exit Trim, ACSI K-103 REX, Existing SARGENT 8810, Verkada PIM Hub'
m1=L('t-m1.json'); m2=L('t-m2.json')
for m,v in ((m1,'24'),(m2,'12')):
    m['notes']['paragraphs'][0]=f'1. Panel Terminations: L6 (shielded 18/4) White A and Green B on the AC12 RS-485, one linear chain AC12 - PIM - GWE. Red + and Black - to {v} VDC.'
for s in (a,c1,c2,c3,m1,m2): json.dump(s,open(f"w-{s['code'].lower()}.json",'w'),indent=1)
print('ok')
