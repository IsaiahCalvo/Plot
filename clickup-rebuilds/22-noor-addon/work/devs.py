import json
bx,by,pin=1.763,2.223,0.005749; k=5000/1249
cams=[("EDC-01",778,713,"CD43","CD43-E","N16","Main Entrance, exterior",180),
("EDC-02",573,692,"CD63","CD63-E","N16","Southwest corner, exterior (playground)",205),
("EDC-03",567,535,"CD43","CD43-E","N16","Northwest corner, exterior (parking lot)",250),
("IDC-01",775,682,"CM42","CM42","N7","Main Entrance vestibule",180),
("IDC-02",765,628,"CD43","CD43","N1","Main hallway, facing west",270),
("IDC-03",779,612,"CD43","CD43","N1","Main hallway, facing east",90)]
rows=[]
for c in cams:
  px=(c[1]/1.1403-82)*k; py=(c[2]/1.1403-224)*k
  rows.append(dict(block=c[3],sheet="B01",at=f"{bx+px*pin:.3f},{by+py*pin:.3f}",location=c[6],model=c[4],typical=c[5],oldTag=c[0]))
  print(c[0],rows[-1]['at'])
json.dump(rows,open('/tmp/claude-0/s2/devices.json','w'),indent=1)
json.dump([c[7] for c in cams],open('/tmp/claude-0/s2/headings.json','w'))
