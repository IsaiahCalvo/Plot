import json,sys
box={'B01':(1.595,0,0.00727),'B02':(1.255,0,0.00744),'B03':(-0.56,0.075,0.009327),'B04':(7.196,0,0.00447)}
def at(sh,x,y):
    bx,by,pi=box[sh]; return [round(bx+x*pi,3),round(by+y*pi,3)]
R=[]
def add(sh,block,x,y,loc,typ=None,zone=None,old=None):
    r={"block":block,"sheet":sh,"at":at(sh,x,y),"location":loc}
    if typ: r["typical"]=typ
    if zone: r["zone"]=zone
    if old: r["oldTag"]=old
    R.append(r)
# Beers Street (B01)
add('B01','SPK',1035,960,'Cafeteria','V5','BS','SPK-001'); add('B01','SPK',1370,976,'Cafeteria','V5','BS','SPK-002'); add('B01','SPK',1382,1296,'Cafeteria / Kitchen','V5','BS','SPK-003')
add('B01','HRN',2284,2659,'Gym',None,'BS','SPK-004'); add('B01','HRN',1773,2903,'Exterior, Gym Side',None,'BS','SPK-005')
# Middle Road (B02)
mr=[(804,1220,'Room 9'),(1010,1270,'Room 10'),(1394,1267,'Room 11'),(1655,1264,'Room 12'),(1886,1267,'Room 13'),(2404,1257,'Room 14'),(2692,1260,'Room 15'),
    (2686,1486,'Room 16'),(2416,1486,'Room 17'),(2073,1489,'Room 18'),(1114,1492,'Room 8'),(1430,1489,'Cafeteria'),(1587,1496,'Room 6, Kitchen'),
    (1721,1660,'Room 5'),(2022,1667,'Room 19'),(1730,1825,'Room 4, Small Group Instruction'),(1720,2064,"Custodian's Office")]
for x,y,l in mr: add('B02','SPK',x,y,l,'V6','MR')
add('B02','HRN',1335,1603,'Cafeteria',None,'MR'); add('B02','HRN',2284,1684,'Corridor at Room 19',None,'MR'); add('B02','HRN',3640,2165,'Exterior at Door 13',None,'MR')
# Cove Road (B03): crop starts at 60,120
add('B03','SPK',1893,991,'Cafeteria','V5','CR','SPK-001')
# Existing head ends
add('B01','PAHE',2560,1726,'Main Office',None,'BS','OLD PA'); add('B02','PAHE',1490,2541,'Main Office',None,'MR','OLD PA')
add('B03','PAHE',2942,1428,'Secretary',None,'CR','OLD PA'); add('B04','PAHE',1314,4018,'Nurse',None,'SY','OLD PA')
json.dump(R,open(sys.argv[1],'w'),indent=1); print(len(R))
