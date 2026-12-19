# South River HS: C1 existing Assa Abloy Aperio wireless lock (re-paired, not bought); M1 existing Aperio AH30 hub, rewired on a new shielded 18/4 RS-485 + 12 V daisy chain from its Verkada AC42. From job 113's C1/M1.
import json, copy
c1=json.load(open('src-c1.json')); m1=json.load(open('src-m1.json'))
lk=c1['parts'][0]
lk.update(productId='Assa Abloy Aperio',label='Wireless Lock (Existing)',byOthers=True,
  keyText='Existing Assa Abloy Aperio wireless lock (reuse; re-pair to its assigned AH30 hub)')
c1['subtitle']='Existing Assa Abloy Aperio Wireless Lock on an AH30 Hub'
c1['notes']['paragraphs']=[
 'Existing Lock: Reuse the installed Aperio wireless lock as it is. Do not replace the lock, trim or batteries without project-manager approval.',
 'Pairing: Pair the lock to the AH30 hub named on the Door Schedule (Type M1), then confirm its name, hub membership and schedule in Verkada Command.',
 'Ingress: The lock reads the card and sends it by radio to its AH30 hub, which passes it to the Verkada AC42 over RS-485. A valid card unlocks the outside lever.',
 'Egress: Free egress at all times by the inside lever. The lock reports door position and REX by radio.',
 'No Cable: Pull no cable to the door. Keep the lock within its hub\'s radio range (Assa Abloy: 25 m / 82 ft, less through walls).',
 'Test: Operate each lock from Verkada Command after pairing; report any failed lock or door hardware to the project manager.']
g=m1['parts'][0]
g.update(productId='Assa Abloy AH30',label='Wireless Lock Hub (Aperio)',byOthers=True,
  keyText='Existing Assa Abloy Aperio AH30 communication hub (reuse; relocate where shown), RS-485 and 12 VDC from the Verkada AC42 chain')
m1['subtitle']='Existing Aperio AH30 Wireless Lock Hub on a Verkada AC42 Chain'
m1['labelLegend']=['Cable Label:','xx-Floor Number','yy-Hub Number']
m1['cables'][0]['label']='HUB-xx-yy'
m1['notes']['paragraphs']=[
 '1. New Cable: Shielded 18/4 plenum (L6). One pair for RS-485 A/B, one pair for 12 VDC +/-. Keep polarity the same end to end.',
 '2. Daisy Chain: Wire each AC42\'s hubs as one linear RS-485 chain in the order on the plan (AC42 Door 1 RS-485, then hub to hub). No star connections or T-taps.',
 '3. Shield: Bond the shield / drain at the AC42 only; insulate it at every hub and at the far end.',
 '4. Power: 12 VDC from the existing power supply in the closet; check 12 V and polarity at every hub before connecting it.',
 '5. Labels: Label both ends of every run and every hub transition with the serving ACP and hub ID.',
 '6. Reuse: The AH30 hubs are existing; relocate them where shown and give each its own RS-485 address. Up to 4 hubs on one AC42.']
for s in (c1,m1): json.dump(s,open(f"t-{s['code'].lower()}.json",'w'),indent=1)
print('ok')
