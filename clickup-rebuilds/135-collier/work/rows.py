# Job 135 Collier NYC: camera spots = EDC design marker fill centres (page pt) -> Viewport in.
import json
f=lambda X,Y:[round(-1.345+X*0.033617,3),round(-0.984+Y*0.033617,3)]
C=[('C-C-09',114,347),('C-C-08',60,451),('C-C-07',94,523),('C-C-06',223,460),('C-C-05',304,527),('C-C-04',425,429),('C-C-03',690,435),('C-C-02',938,402),('C-C-01',859,254)]
F1=[('C-1-01',996,153,'CY'),('C-1-02',931,211,'CD43'),('C-1-03',948,141,'CD43'),('C-1-04',814,184,'CD43'),('C-1-05',1003,451,'CD53'),('C-1-06',276,488,'CD43'),('C-1-07',151,489,'CD43'),('C-1-08',175,568,'CD43'),('C-1-09',90,565,'CY'),('C-1-10',94,431,'LPR'),('C-1-11',91,136,'CY')]
EL=[('C-EL-01',212,560),('C-EL-02',237,560),('C-EL-03',262,560),('C-EL-04',846,144),('C-EL-05',877,144),('C-EL-06',908,144),('C-EL-07',529,481)]
F2=[('C-2-01',444,156),('C-2-02',645,157)]
R=[('C-R-01',175,568,'CD53'),('C-R-02',352,562,'CH'),('C-R-03',770,396,'CY'),('C-R-04',773,246,'CH'),('C-R-05',946,200,'CD53'),('C-R-06',751,170,'CD53')]
blk={'CD43':'Verkada CD43','CD53':'Verkada CD53-E','CY':'Verkada CY53-E','CH':'Verkada CH53-E','LPR':'Verkada CB62-E','CM42':'Verkada CM42'}
rows=[]
for t,x,y in C: rows.append({"block":blk['CD43'],"sheet":"B01","at":f(x,y),"oldTag":t,"location":"Cellar, new Cat6 free-air run to MDF"})
for t,x,y,m in F1:
  loc={"CD43":"First floor interior, EC-Link above camera on existing coax","CY":"First floor exterior, EC-Link above nearest interior ceiling, 20 ft patch cord","CD53":"First floor exterior, EC-Link in nearest ceiling, 20 ft patch cord","LPR":"First floor exterior LPR, new Cat6 home run to MDF"}[m]
  rows.append({"block":blk[m],"sheet":"B02","at":f(x,y),"oldTag":t,"location":loc})
for t,x,y in EL: rows.append({"block":blk['CM42'],"sheet":"B02","at":f(x,y),"oldTag":t,"location":"Elevator cab, EC-Link on top of cab, traveler coax by others"})
for t,x,y in F2: rows.append({"block":blk['CD53'],"sheet":"B03","at":f(x,y),"oldTag":t,"location":"Second floor exterior, EC-Link in NEMA 4X box at camera"})
for t,x,y,m in R:
  loc={"CD53":"Roof, EC-Link in Carlon 6x4x2 NEMA 4X box","CY":"Roof, arm + pendant cap, EC-Link in NEMA 4X box","CH":"Roof corner, local 120 V + TL-POE170S + EC-Link Plus in Carlon 8x6x4 box"}[m]
  rows.append({"block":blk[m],"sheet":"B04","at":f(x,y),"oldTag":t,"location":loc})
json.dump(rows,open('/mnt/project-files/clickup-rebuilds/135-collier/work/rows.json','w'),indent=1)
print(len(rows))
