import json, math, pymupdf as fitz, re
R=json.load(open('raw.json')); M=json.load(open('matched.json'))
BOX=(0.136,0.667); PI=0.024242
def sheet(vx,vy):
    ax=193+(vx-300)*0.636; ay=121+(vy-300)*0.636
    return [round(BOX[0]+ax*PI,3), round(BOX[1]+ay*PI,3)]
ctr=lambda r: ((r[0]+r[2])/2,(r[1]+r[3])/2)
p=fitz.open('/mnt/project-files/clickup-rebuilds/01-davion/originals/davion_design_doc_v1061326.pdf')[0]
words=[(w[4],(w[0]+w[2])/2,(w[1]+w[3])/2) for w in p.get_text('words') if w[0]<2090]
lab=lambda pre: [w for w in words if re.match(rf'^{pre}-\d+$',w[0])]
def pair(labels,pool):
    out=[];used=set()
    for t,x,y in sorted(labels):
        j=min((j for j in range(len(pool)) if j not in used), key=lambda j: math.dist((x,y),ctr(pool[j])))
        used.add(j); out.append((t,ctr(pool[j])))
    return out
rows=[]
motion=R['motion']; exp=R['exp']
for t,c in pair(lab('MSEN'),motion): rows.append({'block':'MS','sheet':'B01','at':sheet(*c),'description':t})
for t,c in pair([w for w in words if re.match(r'^P-\d$',w[0])],motion): rows.append({'block':'KP','sheet':'B01','at':sheet(*c),'description':t})
for t,c in pair(lab('BE'),exp): rows.append({'block':'BE','sheet':'B01','at':sheet(*c),'description':t})
for t,c in pair(lab('ST'),exp): rows.append({'block':'SS','sheet':'B01','at':sheet(*c),'description':t})
for t,c in pair(lab('BP52'),exp): rows.append({'block':'BP','sheet':'B01','at':sheet(*c),'description':t})
for m in M:
    if m['label'].startswith('IDS-'): rows.append({'block':'DPC','sheet':'B01','at':sheet(*m['at']),'description':m['label']})
json.dump(rows,open('devices-alarm.json','w'),indent=0)
for r in rows: print(r['block'],r['description'],r['at'])
