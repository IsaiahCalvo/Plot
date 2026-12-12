import json, math
m=json.load(open('/mnt/project-files/clickup-rebuilds/153-spectrum-360/work/marks.json'))
m.append(['TD53',278.4,782.8,26,39])
bx,by,pi=0.106,3.82,0.009698
at=lambda x,y:f"{bx+x*pi:.3f},{by+y*pi:.3f}"
CL={'IDF-1':(600,760),'MDF':(1440,760),'IDF-2':(2200,760)}
B={'CD53':'Verkada CD53','CD63':'Verkada CD63-E','CB62':'Verkada CB62-E','CH63':'Verkada CH63-E'}
rows=[];doors=[]
for k,x,y,w,h in m:
    cl=min(CL,key=lambda c:math.hypot(CL[c][0]-x,CL[c][1]-y))
    if k=='TD53': doors.append(dict(block='IC',sheet='B01',at=at(x,y),closet=cl,typical='library:A29',location='Entrance (TD53)'))
    else: rows.append(dict(block=B[k],sheet='B01',at=at(x,y),closet=cl))
json.dump(rows,open('/mnt/project-files/clickup-rebuilds/153-spectrum-360/work/rows.json','w'),indent=0)
json.dump(doors,open('/mnt/project-files/clickup-rebuilds/153-spectrum-360/work/doors.json','w'),indent=0)
print(len(rows),len(doors)); [print(c,at(*v)) for c,v in CL.items()]
