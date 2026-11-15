# Device rows for South River HS: 5 existing AC42s, 20 AH30 hubs, 59 Aperio locks; hub and panel assignments from the Door Schedule.
import json
S=json.load(open('spots.json')); K=0.021902; BX=1.999
at=lambda p,dx=0,dy=0:f"{round(BX+p[0]*K+dx,2)},{round(p[1]*K+dy,2)}"
sched={  # hub: (acp, locks)
 'HUB-1-01':('ACP-1-01','01 02 03 04'),'HUB-1-02':('ACP-1-01','05 06 07 08'),'HUB-1-03':('ACP-1-01','09 10 11'),'HUB-1-04':('ACP-1-01','12 43 44'),
 'HUB-1-05':('ACP-1-02','13 14 15 16'),'HUB-1-06':('ACP-1-02','17 18'),'HUB-1-07':('ACP-1-02','19 25 24'),'HUB-1-08':('ACP-1-02','23 21 22 20'),
 'HUB-1-09':('ACP-1-03','26 27 28'),'HUB-1-10':('ACP-1-03','29 30'),'HUB-1-11':('ACP-1-03','31'),'HUB-1-12':('ACP-1-03','45'),
 'HUB-1-13':('ACP-1-04','32 33 34'),'HUB-1-14':('ACP-1-04','35 36 37'),'HUB-1-15':('ACP-1-04','38 39 40'),'HUB-1-16':('ACP-1-04','41 42'),
 'HUB-2-01':('ACP-2-01','01 02 03 04'),'HUB-2-02':('ACP-2-01','05 06 07 08'),'HUB-2-03':('ACP-2-01','09 10 11'),'HUB-2-04':('ACP-2-01','12 13 14')}
room={'1-01':'Rm 142','1-02':'Rm 143','1-03':'Girls BR near 138','1-04':'Rm 141','1-05':'Mens BR near 138','1-06':'Rm 139','1-07':'Rm 138','1-08':'Rm 137','1-09':'Rm 136','1-10':'Rm 135','1-11':'Rm 136A','1-12':'Rm 134','1-43':'Rm 133','1-44':'Rm 132',
 '1-13':'Rm 129B','1-14':'Rm 130','1-15':'Rm 127','1-16':'CST 128','1-17':'Rm 125','1-18':'Rm 125.1','1-19':'Rm 123','1-25':'Mens BR near 120','1-24':'Rm 123A.4','1-23':'Rm 123A.2','1-21':'Rm 123B','1-22':'Nurse Office','1-20':'Rm 123A',
 '1-26':'Girls BR near 120','1-27':'Rm 120','1-28':'Rm 119','1-29':'Rm 117','1-30':'Rm 115','1-31':'Music Rm','1-45':'Rm 113D','1-32':'Girls BR near 114','1-33':'Mens BR near 114','1-34':'Rm 112',
 '1-35':'Rm 111','1-36':'Rm 109','1-37':'Rm 110','1-38':'Girls BR near 104','1-39':'Mens BR near 104','1-40':'Rm 104','1-41':'Rm 103','1-42':'Rm 101',
 '2-01':'Rm 216','2-02':'Rm 214','2-03':'Mens BR near 210','2-04':'Rm 213','2-05':'Girls BR near 210','2-06':'Rm 211','2-07':'Rm 210','2-08':'Rm 209','2-09':'Rm 208','2-10':'Rm 206','2-11':'Rm 205','2-12':'Rm 204','2-13':'Rm 201','2-14':'Rm 203'}
CL={'ACP-1-01':'IDF 136','ACP-1-02':'IDF 136','ACP-1-03':'IDF 116','ACP-1-04':'IDF 107','ACP-2-01':'IDF 208'}
IDF={'IDF 136':(1,(544,105)),'IDF 116':(1,(906,574)),'IDF 107':(1,(505,600)),'IDF 208':(2,(478.6,176.5))}
rows=[]
for i,(acp,cl) in enumerate(CL.items()):
    fl,p=IDF[cl]; dx=0.45 if acp=='ACP-1-02' else 0
    rows.append(dict(block='ACP',sheet=f'B0{fl}',at=at(p,dx,0.55),closet=cl,location=cl,model='AC42',tag=acp))
for hub,(acp,locks) in sched.items():
    fl=hub[4]
    rows.append(dict(block='HUB',typical='M1',sheet=f'B0{fl}',at=at(S[fl]['hubs'][hub]),closet=CL[acp],panel=acp,location='Corridor ceiling, '+hub,tag=hub))
    for n in locks.split():
        t=f'WL-{fl}-{n}'
        rows.append(dict(block='WL',typical='C1',sheet=f'B0{fl}',at=at(S[fl]['locks'][t]),closet=CL[acp],panel=hub,location=room[f'{fl}-{n}'],door=room[f'{fl}-{n}'],tag=t))
json.dump(rows,open('rows.json','w'),indent=1)
from collections import Counter; print(len(rows),Counter(r['block'] for r in rows))
