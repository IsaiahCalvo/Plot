import json
BOX={'B01':(-1.979,-5.927,0.049587),'B02':(-1.78,1.176,0.040388),'B03':(-8.679,-1.46,0.059294)}
def at(sh,x,y):
    bx,by,pi=BOX[sh]; return f"{bx+(792-y)*pi:.3f},{by+x*pi:.3f}"
S={
 'B01':dict(cl=['MDF, Admin Building'],new=[(327,354),(280,428),(379,425),(393,423),(405,399),(397,458),(358,535)],old=[(346,402),(331,433)],ptp=[]),
 'B02':dict(cl=['DVR-1','DVR-2'],new=[(281,266),(237,337),(162,559),(188,568),(184,617)],
   old=[(178,57),(185,53),(152,148),(172,161),(180,157),(288,172),(296,168),(292,383),(296,374),(278,389),(153,510),(156,534),(140,546),(213,577),(222,570),(210,592),(335,270),(345,268)],ptp=[(310,193),(338,243),(258,388)]),
 'B03':dict(cl=['MDF, Otlowski Gardens'],new=[(258,476)],old=[(182,386),(195,400),(215,395),(212,410),(178,413),(302,437),(316,437),(131,477),(147,485),(156,488)],ptp=[(253,392),(178,422),(203,418)]),
}
CLPT={'MDF, Admin Building':('B01',(360,440)),'DVR-1':('B02',(130,50)),'DVR-2':('B02',(150,505)),'MDF, Otlowski Gardens':('B03',(188,362))}
new=[];old=[]
for sh,v in S.items():
    for x,y in v['new']:
        cl=min(v['cl'],key=lambda c:(CLPT[c][1][0]-x)**2+(CLPT[c][1][1]-y)**2)
        new.append(dict(block='Verkada CD43-E',sheet=sh,at=at(sh,x,y),closet=cl,location='New exterior camera (owner mark)'))
    for x,y in v['old']:
        old.append(dict(block='C',sheet=sh,at=at(sh,x,y),closet='none',description='Existing camera on the DVR',location='Existing camera, to remain'))
    for x,y in v['ptp']:
        old.append(dict(block='PTP',sheet=sh,at=at(sh,x,y),closet='none',description='Existing antenna',location='Existing antenna, to remain'))
json.dump(new,open('work/new.json','w'),indent=0); json.dump(old,open('work/old.json','w'),indent=0)
for c,(sh,(x,y)) in CLPT.items(): print(c,sh,at(sh,x,y))
print(len(new),len(old))
