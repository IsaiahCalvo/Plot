import json
spk=json.load(open('/tmp/claude-0/sr/spk-rooms.json'))
LOC={0:"Basement Storage B-101",1:"Basement Storage B-101",2:"Basement Storage B-101",3:"Basement Storage B-101",4:"Basement Storage B-101",5:"Water Service B-103",6:"Boiler Room B-105",7:"Boiler Room B-105",
8:"Classroom 117",9:"Classroom 113",10:"Classroom 103",11:"Open Room A-101",12:"Classroom 107",13:"Classroom 109",14:"Classroom 109",15:"Faculty Office 119",16:"Corridor C03",17:"Commons - Cor C03",18:"Commons - Cor C03",19:"Corridor C03",20:"Commons - Cor C03",21:"Corridor C03",22:"Corridor C03",23:"Secretary 110",24:"Corridor at Elevator",25:"Classroom 118",26:"Classroom 116",27:"Conference Room 114",28:"Staff Toilet A-100A",29:"Classroom 106",30:"Classroom 108",31:"Classroom 104",32:"Small Group Instructional 102",33:"Corridor C02A",34:"Secretary 110",35:"Corridor C02A",36:"Admissions G-101B",37:"Meeting Room G-101C",38:"Corridor C02",39:"Boys Toilet G-100C",40:"Admissions G-101A",41:"Reception G-101",
42:"Commons - Cor C02",43:"Commons - Cor C02",44:"Electrical G-104",45:"Corridor C01",46:"Lobby G-100",47:"Lobby G-100",48:"Specialty Classroom G-102",49:"Corridor C01",50:"Specialty Classroom G-102",
51:"Commons - L1",52:"Commons - L1",53:"Commons - L1",54:"Commons - L1",55:"Commons - L1",56:"Commons - L1",
57:"Exterior, North Wall",58:"Exterior, North Wall",59:"Exterior, North Wall",60:"Exterior, South Wall",61:"Lobby G-100",62:"West Entry, Corridor C02",63:"East Entry, Corridor C02",64:"Exterior, East Entry at ST2",
65:"Prep 217",66:"Flex Science Lab 205",67:"Flex Science Lab 205",68:"Science Lab 213",69:"Classroom 200",70:"Prep 209",71:"Science Lab 207",72:"Science Lab 211",73:"Corridor C04",74:"Corridor C04",
75:"Prep 217",76:"Corridor C04",77:"Corridor C04",78:"Corridor C04",79:"Corridor C04",80:"Corridor C04",81:"Corridor C04",82:"Corridor C04",83:"Staff Toilet A-200C",84:"Classroom 206",85:"Small Group Instructional 214",86:"Small Group Instructional 216",87:"Room 210",88:"Classroom 208",89:"Staff Toilet A-200B",90:"Small Group Instructional 202",91:"Classroom 204",92:"Office 212",93:"Room 210",94:"Neutral Toilet A-200A",95:"Corridor C04",96:"Corridor C04"}
DESC={'CSD2X2VRU':('Bogen','CSD2X2VRU','2x2 Lay-In Ceiling Speaker','V1',1),'SHS-3T2':('AtlasIED','SHS-3T2','Hidden Ceiling Speaker','V1',2),
'C126WT':('JBL','Control 126WT','In-Wall Speaker','V2',2),'MB8TSLVR':('Bogen','MB8TSLVR','Metal Box Wall Speaker','V2',2),
'A6TW':('Bogen','A6TWHT','Cabinet Speaker, White','V2',4),'A6TB':('Bogen','A6TBLK','Cabinet Speaker, Black','V2',4),'A2TW':('Bogen','A2TWHT','Mini Cabinet Speaker, White','V2',2),'S5TW':('Bogen','S5TW','Cabinet Speaker, White','V2',4)}
def zone(i,loc,p):
    if p==0: return 1
    if p==2: return 7 if ('Corridor' in loc or 'Toilet' in loc) else 6
    if loc.startswith('Exterior'): return 5
    if any(k in loc for k in ('Corridor','Commons','Entry','Elevator')): return 3
    if any(k in loc for k in ('Classroom 1','Faculty','Open Room','Small Group','Conference','Classroom 10')) and not 'Specialty' in loc: return 2
    return 4
BOX={0:(3.295,-4.455,0.022727),1:(2.159,0.886,0.011364),2:(2.159,2.136,0.011364)}
R={0:(81.8912,173.1166,1331.2585,1067.0499),1:(81.8912,173.9133,1331.2585,1066.2532),2:(81.8912,173.9133,1331.2585,1066.2532)}
SHEET={0:'B01',1:'B02',2:'B03'}
rows=[]
for i,s in enumerate(spk):
    p=s['page']; x0,y0,x1,y1=R[p]
    X=(s['px']-x0)*3024/(x1-x0); Y=(s['py']-y0)*2160/(y1-y0)
    bx,by,k=BOX[p]
    mk,model,desc,typ,w=DESC[s['model']]
    loc=LOC[i]; z=zone(i,loc,p)
    rows.append(dict(idx=i,block='SPK',sheet=SHEET[p],at=f"{bx+X*k:.3f},{by+Y*k:.3f}",location=loc,model=model,description=f"{mk} {desc}",typical=typ,zone=str(z),_w=w,_p=p))
rows.sort(key=lambda r:(r['_p'],int(r['zone']),float(r['at'].split(',')[1])//2,float(r['at'].split(',')[0])))
json.dump(rows,open('/tmp/claude-0/sr/rows.json','w'),indent=0)
from collections import Counter
print(Counter((r['_p'],r['zone']) for r in rows))
print(sum(r['_w'] for r in rows))
