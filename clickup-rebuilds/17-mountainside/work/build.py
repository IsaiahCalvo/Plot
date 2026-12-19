import json, math, sys
W='/mnt/project-files/clickup-rebuilds/17-mountainside/work/'
raw=json.load(open(W+'raw.json'))
# Sheet placement from `sheet scale` replies (Viewport inches)
BOX={0:dict(x=6.902,y=1.465,pi=0.026394,sheet='B01'),1:dict(x=3.938,y=0.939,pi=0.014547,sheet='B02')}
TF={0:((549.0,0.0,-0.0,-630.8599853515625,38.875,648.0),617,709),
    1:((-1.1140999794006348,-638.3200073242188,-500.7200012207031,0.8738999962806702,520.9169921875,773.1260986328125),1773,1390)}
def toimg(p,x,y):
    (a,b,c,d,e,f),Wd,H=TF[p]
    det=a*d-b*c; X=x-e; Y=y-f
    u=( d*X - c*Y)/det; v=(-b*X + a*Y)/det
    return u*Wd, H - v*H   # upright pixel (image was stored flipped)
def tosheet(p,px,py):
    B=BOX[p]; return [round(B['x']+px*B['pi'],3), round(B['y']+py*B['pi'],3)]
BW={'112':(198,44),'113':(272,41),'115':(330,41),'111':(195,136),'110':(225,199),'109':(225,262),'108':(225,322),'107':(225,387),
 'Media Center':(110,379),'116':(308,174),'117':(308,233),'118':(305,289),'119':(305,359),'120':(300,447),'121':(300,474),
 '135':(425,409),'134':(474,409),'133':(525,409),'131':(474,549),'132':(548,552),'Staff':(418,564),'Maintenance':(378,549),
 'Cafeteria':(335,647),'Stage':(215,631),'Gym':(215,546),'West Wing':(90,500)}
DF={'CR 16':(1066,69),'CR 19':(757,134),'CR 18':(848,133),'CR 17':(934,133),'CR 15':(1067,158),'CR 14':(1066,254),
 'CR 1':(1641,390),'CR 2':(1640,485),'CR 2A':(1643,592),'CR 3':(1513,477),'CR 4':(1425,477),'CR 5':(1336,476),'CR 6':(1247,476),
 'CR 7':(1150,473),'CR 8':(1067,473),'CR 9':(942,444),'CR 10':(860,444),'CR 11':(772,444),'CR 12':(708,452),'CR 13':(621,454),
 'Media Center':(448,451),'Reading Room':(553,540),'CR 12A':(708,557),'Faculty Lounge':(773,562),'Custodian':(1051,611),
 'Staff Work Room':(1119,611),'Maintenance':(1120,676),'A.P.R.':(1224,670),'Room D':(1381,597),'Room C':(1421,597),'Room B':(1470,597),'Room A':(1510,597),
 'CR 26B':(952,622),'CR 26A':(955,675),'CR 27 Art':(951,770),'Boys Locker Room':(190,645),'Girls Locker Room':(118,772),
 'Gymnasium':(300,788),'CR 30':(597,712),'CR 29':(714,783),'CR 28':(806,821),'Special Services':(483,833),'CR 21':(442,884),
 'CR 22':(417,923),'CR 23':(375,996),'Stage':(190,940),'CR 25B':(183,1033),'CR 25A':(148,1090),'CR 24':(327,1109),
 'Cafeteria':(640,991),'Kitchen':(597,1114),'Main Office':(1014,972),"Principal's Office":(1068,986),'Guidance':(1104,999),'Health':(1159,1022),
 'CR 36':(1231,1086),'CR 35':(1325,1127),'CR 31':(1027,1119),'CR 32':(1103,1169),'CR 33':(1185,1210),'CR 34':(1269,1256)}
LAB={0:BW,1:DF}
def near(p,px,py):
    best=min(LAB[p].items(), key=lambda kv: math.hypot(kv[1][0]-px,kv[1][1]-py))
    return best[0]
# legend filters
def legend(p,k,x,y,w):
    if p==0: return y>630
    return x>355 and y<262
BLOCK={'single':'DPC','double':'DPC','motion':'MS','videomotion':'MS','hub':'BE','siren':'SS','keypad':'KP'}
ORDER=['hub','keypad','siren','motion','videomotion','single','double']
rows=[]; pts={}
for p in (0,1):
    items=raw[str(p)]['items']
    # sirens: merge fragments within 12 pt
    sir=[]
    for x,y,w,h in items['siren']:
        if legend(p,'siren',x,y,w): continue
        g=[s for s in sir if math.hypot(s[0]-x,s[1]-y)<14]
        if g: g[0][2].append((x,y))
        else: sir.append([x,y,[(x,y)]])
    items=dict(items); items['siren']=[[sum(a for a,_ in s[2])/len(s[2]), sum(b for _,b in s[2])/len(s[2]),0,0] for s in sir]
    for k in ORDER:
        for x,y,w,h in items[k]:
            if legend(p,k,x,y,w) or w>15: continue
            px,py=toimg(p,x,y)
            loc=near(p,px,py)
            r={'block':BLOCK[k],'sheet':BOX[p]['sheet'],'at':tosheet(p,px,py),'location':loc,'_kind':k,'_px':[round(px),round(py)]}
            rows.append(r)
from collections import Counter
print(Counter((r['sheet'],r['_kind']) for r in rows))
json.dump(rows,open(W+'devices.json','w'),indent=0)
