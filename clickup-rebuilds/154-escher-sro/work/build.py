import json
st=json.load(open('/mnt/project-files/clickup-rebuilds/154-escher-sro/work/stacks.json'))
BOX={'0':('B01',4.846,-1.746,0.037875),'1':('B02',6.826,0.446,0.030994),'2':('B03',6.931,0.571,0.030645)}
CL={'0':'MDF','1':'IDF-2','2':'IDF-3'}
rows=[]
for k,pts in st.items():
    sh,bx,by,pi=BOX[k]
    for x,y,w,h in pts:
        if w<20: continue
        rows.append(dict(block='WAP',sheet=sh,at=f"{bx+(x-22)*pi:.3f},{by+(y+5)*pi:.3f}",closet=CL[k],model='AP-505',location='Per Wi-Fi survey'))
json.dump(rows,open('/mnt/project-files/clickup-rebuilds/154-escher-sro/work/rows.json','w'),indent=0)
for k,(sh,bx,by,pi) in BOX.items(): print(CL[k],sh,f"{bx+205*pi:.3f},{by+400*pi:.3f}")
print(len(rows))
