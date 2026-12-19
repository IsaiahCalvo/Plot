import pymupdf as f, json, sys
d=f.open('/mnt/project-files/clickup-rebuilds/09-specialty-steel/originals/pa-design.pdf');p=d[0]
BX,BY,PI=8.614,2.354,0.006735   # plan box on B01, inches per image px
def sheet(x,y):
    px=(x-535)/801*2225; py=(y-450)/936*2601
    return [round(BX+px*PI,3), round(BY+py*PI,3)]
tags={w[4]:((w[0]+w[2])/2,(w[1]+w[3])/2) for w in p.get_text('words') if w[4].startswith('SKR')}
yel=set(); red=[]
for dr in p.get_drawings():
    r=dr['rect']
    if not (535<r.x0<1336 and 450<r.y0<1390): continue
    if dr.get('fill')==(1.0,1.0,0.0) and round(r.width)==12: yel.add((round(r.x0+6),round(r.y0+6)))
    if dr.get('fill')==(1.0,0.0,0.0) and round(r.width)==29: red.append((r.x0+14.5,r.y0+14.5))
rows=[]
for i in range(1,14):
    tx,ty=tags[f'SKR-{i}']
    c=min(yel,key=lambda q:(q[0]-tx)**2+(q[1]-ty)**2)
    rows.append({"block":"HRN","sheet":"B01","at":sheet(*c),"zone":"1","oldTag":f"SKR-{i}"})
rows.append({"block":"SPK","sheet":"B01","at":sheet(918,1322),"zone":"1","location":"Maintenance","oldTag":"SKR-14"})
for (x,y) in sorted(red,key=lambda q:(q[1],q[0])):
    rows.append({"block":"VAR","sheet":"B01","at":sheet(x,y),"zone":"1"})
rows.append({"block":"AMP","sheet":"B01","at":sheet(768,487),"location":"Office Headend Closet"})
json.dump(rows,open(sys.argv[1],'w'),indent=1); print(len(rows))
