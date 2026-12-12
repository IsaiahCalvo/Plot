# Job 134 Laundry Capital Woodside: camera spots on the Polycam plan (50 dpi PNG px -> pt x1.44 -> Viewport in).
import json
f=lambda px,py:[round(4.089+px*1.44*0.019749,3),round(-5.925+py*1.44*0.019749,3)]
cams=[("Verkada CF83-E",(405,450),None,"Washer aisles, north half (fisheye)"),
("Verkada CF83-E",(405,820),None,"Washer aisles, south half (fisheye)"),
("Verkada CD53-E",(135,925),75,"Front entrance doors (Street side, west)"),
("Verkada CD53-E",(600,930),315,"Corner entrance door (southeast)"),
("Verkada CD53-E",(690,745),255,"Side double doors (east)"),
("Verkada CD53-E",(450,305),180,"Rear doors and folding counters (north)"),
("Verkada CD53-E",(130,335),135,"Northwest corner door"),
("Verkada CD53-E",(680,385),225,"Attendant counter / change machine area")]
rows=[]
for b,p,h,loc in cams:
  r={"block":b,"sheet":"B01","at":f(*p),"location":loc}
  rows.append((r,h))
json.dump([r for r,_ in rows],open('/mnt/project-files/clickup-rebuilds/134-laundry-capital/work/rows.json','w'),indent=1)
json.dump([h for _,h in rows],open('/mnt/project-files/clickup-rebuilds/134-laundry-capital/work/heads.json','w'))
