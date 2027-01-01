import json
bx,by,pi=-4.949,-8.383,0.049593
at=lambda x,y:f"{bx+(792-y)*pi:.3f},{by+x*pi:.3f}"
CL='MDF'
S={'B01':dict(i=[(300,122),(300,205),(380,192),(383,248),(300,265),(300,283),(497,163),(300,370),(430,375),(300,497),(390,560)],e=[(296,598)]),
   'B02':dict(i=[(470,115),(455,290),(490,210),(380,205),(395,565),(490,560)],e=[(295,95),(395,95),(305,615),(455,605)])}
for s in ('B03','B04','B05'): S[s]=dict(i=[(380,212),(452,212),(395,570),(380,600)],e=[])
rows=[]
for sh,v in S.items():
    for x,y in v['i']: rows.append(dict(block='Verkada CM42',sheet=sh,at=at(x,y),closet=CL))
    for x,y in v['e']: rows.append(dict(block='Verkada CD43-E',sheet=sh,at=at(x,y),closet=CL))
json.dump(rows,open('/mnt/project-files/clickup-rebuilds/152-stepping-stone/work/rows.json','w'),indent=0)
print(len(rows), at(330,505))
