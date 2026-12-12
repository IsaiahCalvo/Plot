import json,re,pymupdf as f
W='/mnt/project-files/clickup-rebuilds/162-nyack/work/'
k=0.017225
def at(x,y,pg=1):
    if pg==0: return f"{-0.574+x*0.014343:.3f},{-1.526+y*0.014343:.3f}"
    return f"{-0.443+x*k:.3f},{-4.134+y*k:.3f}"
names=["Nyack High School","Nyack Middle School","Upper Nyack Elementary","Liberty Elementary","Valley Cottage Elementary","Administration Offices"]
# per site: TD63 door, AD64 doors, new retrofit doors (HES9500)
TYPES={0:(1,{2},set()),1:(1,{2},{3}),2:(2,{3},set()),3:(1,{2},set()),4:(1,{2},set()),5:(1,{2,3,4,5,6},{2})}
d=f.open('/mnt/project-files/clickup-rebuilds/162-nyack/orig/design.pdf')
doors=[];
for pg in range(6):
    p=d[pg];W_=p.get_text('words');seen={}
    td,ad64,new=TYPES[pg]
    for j,w in enumerate(W_):
        if not re.fullmatch(r'AC-\d+',w[4]): continue
        if j>0 and W_[j-1][4]=='to': continue          # "INT-1 tied to AC-1"
        x,y=(w[0]+w[2])/2,(w[1]+w[3])/2
        if x>(2290 if pg==0 else 1885): continue
        n=int(w[4][3:])
        if pg==0 and n==5 and abs(x-861)<5: continue   # stray second AC-5 label (16 doors in the totals)
        if pg==5 and n==9 and n in seen: n=10          # second AC-9 is the tenth door
        if (n,round(x),round(y)) in [(a,round(b),round(c)) for a,(b,c) in seen.items()]: continue
        if n in seen: continue
        seen[n]=(x,y)
    for n,(x,y) in sorted(seen.items()):
        kind='TD63' if n==td else ('AD64' if n in ad64 else 'AD34')
        doors.append(dict(page=pg,n=n,x=x,y=y,kind=kind,new=n in new))
from collections import Counter
print(Counter((x['page'],x['kind']) for x in doors))
rows=[];acps=[]
for dd in doors:
    s=f"B0{dd['page']+1}";cl=f"IDF, {names[dd['page']]}"
    loc=f"AC-{dd['n']}"+(' (new retrofit door, HES 9500 surface strike by locksmith)' if dd['new'] else ' (existing Isonas door)')
    r=dict(sheet=s,at=at(dd['x'],dd['y'],dd['page']),closet=cl,oldTag=f"AC-{dd['n']}",location=loc,cableLength=15)
    if not dd['new']: r['hardware']='Existing, reused (owner)'
    if dd['kind']=='TD63': r.update(block='IC',typical='library:A20',cableLength=150)
    else:
        r.update(block='CR')
        acps.append(dict(block='ACP',sheet=s,at=at(dd['x']+18,dd['y']+18,dd['page']),closet=cl,model='AC12',location=f"At door AC-{dd['n']}",oldTag=f"AC12 for AC-{dd['n']}",cable='A1',cableLength=150))
    rows.append(r)
json.dump(rows,open(W+'rows.json','w'),indent=1);json.dump(acps,open(W+'acps.json','w'),indent=1);json.dump(doors,open(W+'doors.json','w'))
print(len(rows),len(acps))
