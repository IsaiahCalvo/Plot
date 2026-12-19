import json
S=json.load(open('spots.json')); BX,BY,BW,BH=0,1.013,32.272,20.882
at=lambda u,v:f"{round(BX+u*BW,2)},{round(BY+v*BH,2)}"
rows=[]
site={'0':('B01','IDF, Bradley Creek ES',(0.2079,0.4329)),'1':('B02','MDF, Murrayville ES',(0.3339,0.4633))}
for k,(sh,cl,(hu,hv)) in site.items():
    base=dict(sheet=sh,closet=cl)
    rows.append(dict(base,block='PA',typical='V17',at=at(hu,hv-0.03),location='PA Headend Rack'))
    rows.append(dict(base,block='AMP',typical='V18',at=at(hu+0.02,hv-0.03),location='PA Headend Rack',zone='Outdoor @ 25 V, Halls and Bathrooms @ 25 V, Classrooms 1 @ 25 V'))
    rows.append(dict(base,block='AMP',typical='V18',at=at(hu+0.04,hv-0.03),location='PA Headend Rack',zone='Classrooms 2 @ 25 V, Lunchroom @ 25 V'))
    for m in S[k]['marks']:
        t=m['t']
        if not t.startswith('PA-'): continue
        n=int(t[3:])
        if k=='0' and n>=6:
            rows.append(dict(base,block='SPK',typical='V1',at=at(m['u'],m['v']),zone='Lunchroom' if n in (6,7) else 'Halls and Bathrooms',location='Lunch Room' if n in (6,7) else 'Restrooms',oldTag=t))
        else:
            rows.append(dict(base,block='HRN',typical='V3',at=at(m['u'],m['v']),zone='Outdoor',location='Building Exterior',oldTag=t if not (k=='1' and m['v']<0.1 and m['u']<0.3) else 'PA-6'))
json.dump(rows,open('rows.json','w'),indent=1); print(len(rows))
