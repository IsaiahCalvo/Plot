import json,sys
sys.path.insert(0,'.')
from pts import R,X
box={'B01':(7.704,0.797,0.00694),'B02':(10.827,0.353,0.00347),'B03':(3.028,0.901,0.004201)}
def lvpx(x,y): return ((x+28.777)/1255.67*2200,(y-683.88)/897.23*1572)
def spot(sheet,x,y):
    bx,by,pin=box[sheet]
    if sheet=='B01':
        X_,Y_=lvpx(x,y); px,py=(X_-200)*3,(Y_-560)*3
    elif sheet=='B02':
        X_,Y_=lvpx(x,y); px,py=(X_-880)*3,(Y_+945)*3
    else:
        px=((x-1180.4)/1087.55*2201-60)*3; py=((y-246.42)/840*1700-130)*3
    return round(bx+px*pin,3),round(by+py*pin,3)
sheet={**{i:'B02' for i in range(1,14)},14:'B01',15:'B01',16:'B03',17:'B03'}
# door facts from the EDC design PDF
D={1:('AC-1','A8','Vestibule 100 (Exit A)','Replace the outside reader with AD34. Reuse existing lock. Existing Aiphone intercom stays and unlatches the door.','Existing lock (reused)'),
2:('AC-2','A8','Exit B, north wing','Replace the outside reader with AD34 (R2). Reuse existing lock.','Existing lock (reused)'),
3:('AC-2','A13','Exit B, north wing','Replace the inside reader with AD34 (R3).',None),
4:('AC-3','A8','Exit B, east','Replace the outside reader with AD34 (R4). Reuse existing electric lock.','Existing lock (reused)'),
5:('AC-3','A13','Exit B, east','Replace the inside reader with AD34 (R5).',None),
6:('AC-4','A8','Tel/IT Rm','Replace the outside reader with AD34. Reuse existing electric lock.','Existing lock (reused)'),
7:('AC-5','A8','New Corr. 224','New inside AD34 (R7). New recessed HES 1500 electric strike.','HES 1500-630'),
8:('AC-5','A13','Corridor 221','New outside AD34 (R8).',None),
9:('AC-6','A7','Corridor 221','New inside reader only, AD34. Connect to the electrified exit device (panic bar).','Electrified exit device (by others)'),
10:('AC-7','A8','Mech 220','New outside reader only, AD34. New HES 9600 surface rim strike.','HES 9600-630'),
11:('AC-8','A7','Exist. Lunch Room 227','New inside reader only, AD34. Connect to the electrified exit device (panic bar).','Electrified exit device (by others)'),
12:('AC-9','A7','Corr./Ramp 218','New inside reader only, AD34. Connect to the electrified exit device (panic bar).','Electrified exit device (by others)'),
13:('AC-10 (Elev. Fl. 2)','A13','Lobby 202','AD34 beside the elevator call switch. The call switch runs through the controller relay (dry).',None),
14:('AC-11 (Elev. Fl. 1)','A13','Lobby 102','AD34 beside the elevator call switch. The call switch runs through the controller relay (dry).',None),
15:('AC-12','A8','Lobby 102','New outside reader only, AD34. New HES 9600 surface rim strike.','HES 9600-630'),
16:('AC-13','A8','South exit, Room 113','New outside reader only, AD34. New HES 9600 surface rim strike.','HES 9600-630'),
17:('AC-14','B5','Entry 100','Replace the outside reader with AD34. Reuse existing maglock.','Existing maglock (reused)')}
rows=[]
for i in range(1,18):
    door,typ,loc,desc,lock=D[i]; sh=sheet[i]; x,y=spot(sh,*R[i])
    r={'block':'CR','sheet':sh,'at':f'{x},{y}','door':door,'typical':typ,'location':loc,'description':desc,'oldTag':f'R{i}','model':'AD34','closet':'IDF-1' if i<=11 else 'IDF-2'}
    if lock: r['lockModel']=lock
    rows.append(r)
json.dump(rows,open('devices.json','w'),indent=1)
print('IDF1',spot('B02',*X['IDF1']),'IDF2',spot('B03',*X['IDF2']),'MECH',spot('B01',*X['MECH']),'IC',spot('B02',*X['IC']))
for r in rows: print(r['oldTag'],r['sheet'],r['at'])
