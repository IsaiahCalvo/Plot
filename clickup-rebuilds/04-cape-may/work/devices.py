import json, pymupdf as fitz
d=fitz.open('../originals/cape-may-new-pd.pdf')
co=json.load(open('coords.json')); marks=json.load(open('marks.json'))
def color(page,pt):
    for dr in d[page].get_drawings():
        r=dr['rect']; c=dr.get('color')
        if c and r.width<40 and r.contains(fitz.Point(*pt)): return 'blue' if c[2]>0.5 else ('red' if c[1]<0.1 else 'orange')
# coords.json lost page_pt; recompute in the same order (CY53 twins dropped)
mk=[]; seen=set()
for m in marks:
    if m['xref']==47:
        if m['page'] in seen: continue
        seen.add(m['page'])
    mk.append(m)
assert len(mk)==len(co)
SH={1:'B01',2:'B02',3:'B03'}
# reader i: (location, door name, typical, note)
R={0:("Vehicle entrance, future pedestal","Future Pedestal","",'future'),
 1:("Bicycle Storage 132","Bicycle Storage","A8",''),2:("Sally Port 131","Sally Port to Bicycle Storage","A8",''),
 3:("Processing 125","Processing to Sally Port","A8",''),8:("Sally Port 131","Sally Port to Processing","A8",''),
 4:("Exterior, at Electrical 127","Exterior Door, Electrical","B5",''),6:("Electrical 127","Electrical 127","A8",''),
 5:("Processing 125","Processing, North","A8",''),7:("Storage 130","Storage 130","A8",''),
 9:("Corridor 122","Corridor 122 to Processing","A8",''),10:("Processing 125","Processing, Live Scan","A8",''),
 11:("Stair B","Stair B, First Floor","A8",''),12:("Corridor 122","Corridor 122","A8",''),
 13:("Corridor 107","Corridor 107 at Reception","A8",''),14:("Lobby 100","Lobby Inner Door","A8",''),
 15:("Exterior, Stair B","Stair B Exit","B5",''),16:("Main Entrance","Main Entrance","B5",''),
 23:("Holding Corridor 124","Holding Corridor","A8",''),24:("Elevator","Elevator","A8",''),
 25:("Corridor 204","Armory 209","A8",''),26:("Corridor 204","Evidence Room 210","A8",''),
 27:("Stair B","Stair B, Third Floor","A8",''),28:("Stair A","Stair A, Third Floor","A8",'')}
P={17:"Sally Port 131",18:"Processing 125, Firearm Locker",19:"Processing 125",20:"Processing 125, Cuff Bench",21:"Holding Corridor 124",22:"Reception 101"}
C={29:"Sally Port 131",30:"Sally Port 131",31:"Processing 125",32:"Processing 125, Live Scan",33:"Cell 2",34:"Cell 1",35:"Corridor 122",36:"Corridor 107",37:"Lobby 100",38:"Reception 101",39:"Holding Corridor 124",
   40:"Corridor 204",41:"Lobby 202",42:"Corridor 301",43:"Exterior, South Wall",44:"Exterior, South Wall",45:"Exterior, Northeast Corner",46:"Exterior, Northwest Corner",47:"Exterior, Southeast Corner",48:"Exterior, Southwest Corner",49:"Exterior, Northwest Corner"}
BLK={'CM42':('Verkada CM42','N7',None),'CF83':('Verkada CF83-E','P1',None),'CY53':('Verkada CY53-E','R7',None),
     'CD53':('Verkada CD53','N14',None),'CB62':('Verkada CB53-E','Q1','CB62-E'),'CH53':('Verkada CH53-E','R9',None)}
rows=[];views=[]
for i,(o,m) in enumerate(zip(co,mk)):
    base=dict(sheet=SH[o['floor']],at=o['at'])
    if o['kind']=='reader':
        loc,door,typ,note=R[i]; col=color(m['page'],m['page_pt'])
        r=dict(base,block='CR',location=loc,door=door,model='AD64' if col=='blue' else 'AD34')
        if typ: r['typical']=typ
        rows.append((i,r))
    elif o['kind']=='duress':
        rows.append((i,dict(base,block='PB',location=P[i],description='Wireless panic button (Verkada BR33)',model='BR33')))
    else:
        b,t,model=BLK[o['kind']]
        r=dict(base,block=b,location=C[i],typical=t)
        if model: r['model']=model
        rows.append((i,r))
        if 'heading' in o: views.append((i,o['heading']))
# CB62 headings from the survey wedges (pointing out from the wall, turned with the plan)
views += [(45,330),(46,30)]
json.dump([r for _,r in rows],open('devices.json','w'),indent=1)
json.dump(dict(order=[i for i,_ in rows],views=views),open('devices-meta.json','w'))
from collections import Counter
print(Counter((r['block'],r.get('model'),r.get('typical')) for _,r in rows))
