import json
W='/mnt/project-files/clickup-rebuilds/160-brandywine/work/'
k=0.025175
at=lambda x,y:f"{2.534+x*k:.3f},{-3.66+y*k:.3f}"
k4=0.020025
at4=lambda x,y:f"{5.643+x*k4:.3f},{-0.961+y*k4:.3f}"
img=lambda u,v:(80+u/0.75,180+v/0.75)
F1=[[270.1,254.1],[269.5,404.6],[281.5,652.8],[292.8,800.6],[572.6,804.9],[802.1,804.9],[972.9,804.9],[763.5,805.6],[481.9,818.4],[267.1,867.8]]
F2=[img(*p) for p in [(132,33),(140,181),(138,228),(145,318),(346,466),(477,464),(512,467),(659,469),(290,478),(145,465),(233,433)]]
F3=[img(*p) for p in [(143,30),(146,187),(144,233),(147,346),(130,491),(154,451),(291,478),(266,437),(367,467),(494,466),(520,464),(663,464)]]
B4=[(284.8,378.2),(533.5,379.0),(288.0,1021.5),(93.0,1180.0)]
rows=[]
def r(sheet,a,loc,cl='Tel Room'):
    rows.append(dict(block='C',sheet=sheet,at=a,closet=cl,model='EN-CDUM-008a',location=loc))
for n,(x,y) in enumerate(F1,1): r('B01',at(x,y),f'Floor 1 FCAM-{n:03d}')
r('B01',at(450.0,883.9),'Lobby (second SS icon type)')
for n,(x,y) in enumerate(F2,1): r('B02',at(x,y),f'Floor 2 FCAM-{n:03d}')
for n,(x,y) in enumerate(F3,1): r('B03',at(x,y),f'Floor 3 FCAM-{n:03d}')
for n,(x,y) in enumerate(B4,1): r('B04',at4(x,y),f'Second building camera {n}')
json.dump(rows,open(W+'rows.json','w'),indent=1)
print(len(rows),'closet at',at(304,767))
