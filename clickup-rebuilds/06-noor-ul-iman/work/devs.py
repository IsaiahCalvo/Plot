import json
bx,by,pin=6.56,1.9,0.004088
cams=[ # label, label x0,x1,y0,y1 , block, model, typical, location, heading
("FCAM-001",735.7,756.7,717.4,723.3,"CD43","CD43-E","N16","Exterior, east wall by Closet",95),
("FCAM-002",137.8,158.7,1026.8,1032.8,"CD63","CD63-E","N16","Exterior, southwest corner",135),
("FCAM-003",568.8,589.8,651.0,657.0,"CM42","CM42","N7","Lobby 115B",80),
("FCAM-004",382.1,403.1,713.2,719.2,"CM42","CM42","N7","Corridor 117A",0),
("FCAM-005",383.7,404.7,466.0,471.9,"CM42","CM42","N7","Corridor 117A",180),
("FCAM-006",574.4,595.4,436.9,442.8,"CM42","CM42","N7","Corridor 115A",180),
("FCAM-007",699.6,720.6,289.0,295.0,"CM42","CM42","N7","Corridor 113A",0),
("FCAM-008",332.2,353.2,504.2,510.2,"CM42","CM42","N7","Corridor 117B",270),
]
rows=[]
for c in cams:
  x=(c[1]+c[2])/2; y=(c[3]+c[4])/2-14
  fx=(x-7.826)/1422.548*6740.64; fy=(y-90.303)/1006.026*4767.84
  # crop offset? box is the whole page corner
  sx=bx+fx*pin; sy=by+fy*pin
  rows.append(dict(block=c[5],sheet="B01",at=f"{sx:.3f},{sy:.3f}",location=c[8],model=c[6],typical=c[7]))
  print(c[0],round(sx,2),round(sy,2))
json.dump(rows,open('/tmp/claude-0/s/devices.json','w'),indent=1)
