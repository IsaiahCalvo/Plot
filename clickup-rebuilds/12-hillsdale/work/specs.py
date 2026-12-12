import json,copy
T='/tmp/claude-0/'
def L(n): return json.load(open(T+n+'.json'))
def S(d,n): json.dump(d,open(T+n,'w'),indent=1)
# A8 job copy: AD34 by the door contractor, GRI 4460A door contact by EDC
a8=L('A8')
for p in a8['parts']:
    if p['id']=='CR': p['byOthers']=True; p['keyText']='Card Reader, Verkada AD34 (furnished by the door contractor, terminated by EDC)'
    if p['id']=='DC': p['productId']='GRI 4460A'; p['keyText']='Door Position Switch, Recessed, GRI 4460A'
a8['notes']['paragraphs'].append('Furnished by the door contractor: the AD34 reader, the electric strike and the door hardware. EDC furnishes and installs the door position switch, routes the cables through the frame and makes the final terminations.')
S(a8,'a8-job.json')
# C1 job copy: lock by the door contractor
c1=L('C1')
for p in c1['parts']:
    if p['id']=='LK': p['byOthers']=True
c1['notes']['paragraphs'].append('Furnished by the door contractor: the wireless lock. EDC links it to its PIM400-485 and configures it.')
S(c1,'c1-job.json')
# C3 wireless exit trim
c3=copy.deepcopy(c1); c3['code']='C3'; c3['title']='Door Type C3 Layout and Wiring'
for p in c3['parts']:
    if p['id']=='LK':
        p['label']='Wireless Exit Trim'
        p['keyText']='Schlage, Wireless Exit Trim with Card Reader, REX and Door Position Switch, for an Exit Device, 4 AA Batteries (6 VDC), AD-400-993'
        p['productId']='Schlage AD-400-993'
    if p['id']=='DPS': p['keyText']='Door Position Switch, AD-400-993 option DPS, wired to the trim'
pp=c3['notes']['paragraphs']
pp[0]='Ingress: The exit trim reads the card and sends it by radio to its gateway (PIM400-485, Type M4), which passes it to the access control panel over RS-485. A valid card frees the outside lever.'
pp[1]='Egress: Free egress at all times by the exit device push bar. The trim\'s built-in REX switch and door position switch report by radio.'
S(c3,'c3.json')
# M4 job copy: PIM by the door contractor
m4=L('M4')
for p in m4['parts']:
    if p['id']=='PIM': p['byOthers']=True
m4['notes']['paragraphs'].append('6. Furnished and terminated by the door contractor. EDC connects each PIM400-485 to its controller at the IDF and links its locks.')
S(m4,'m4-job.json')
# A11: TD53 intercom door, no REX
a9=L('a9')
a11=copy.deepcopy(a9); a11['code']='A11'; a11['title']='Door Type A11 Layout and Wiring'
a11['parts']=[p for p in a11['parts'] if p['id']!='REX']
for p in a11['parts']:
    if p['id']=='DC': p['productId']='GRI 4460A'; p['keyText']='Door Position Switch, Recessed, GRI 4460A'
a11['cables']=[c for c in a11['cables'] if c['id'] not in ('L2','E2')]
a11['deviceOrder']=[x for x in a11['deviceOrder'] if x!='REX']
pp=a11['notes']['paragraphs']
for i,t in enumerate(pp):
    if t.startswith('Egress'): pp[i]='Egress: Free egress at all times by mechanical hardware. No request-to-exit device (passive egress).'
pp[:]=[t for t in pp if not t.startswith('L2') and not t.startswith('E2') and 'REX' not in t or t.startswith('Egress')]
pp.append('No REX: Turn off door-forced-open alerts for this door in Command. Every free exit opens the door contact with no REX first.')
pp.append('Furnished by the door contractor: the electric strike and the door hardware. EDC furnishes and mounts the TD53 with its trim plate and rain hood, and furnishes the door position switch.')
a11['circuitExceptions']=a9['circuitExceptions']
S(a11,'a11.json')
# A12: TD53 at a wireless lock door, PoE only
a12=copy.deepcopy(a9); a12['code']='A12'; a12['title']='Door Type A12 Layout and Wiring'
a12['parts']=[p for p in a12['parts'] if p['id'] in ('IC','JB')]
a12['cables']=[c for c in a12['cables'] if c['id']=='A1']
a12['deviceOrder']=['IC']
a12['notes']['paragraphs']=[
 'Ingress: Answer the call in Command, the Verkada app or a TX desk station. Command then unlocks the door\'s wireless lock through its PIM400-485. A card read on the intercom does the same.',
 'Egress: Free egress at all times by the wireless lock\'s inside lever.',
 'Fire Alarm Condition: The wireless lock stays as it is; people can always leave from the inside.',
 'Link the intercom to the wireless lock door in Command. Nothing runs from the intercom to the lock or to an access control panel.',
 'EDC furnishes and mounts the TD53 with its trim plate and rain hood. One CAT6 (A1) to a PoE switch port.']
a12['circuitExceptions']=[]
S(a12,'a12.json')
print('ok')
