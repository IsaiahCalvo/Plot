import json, math
R=json.load(open('raw.json'))
def ctr(r): return ((r[0]+r[2])/2,(r[1]+r[3])/2)
big=[r for r in R['cams']['CY53/CH53'] if (r[2]-r[0])>55 and (r[3]-r[1])>55]
cy=[r for r in R['cams']['CY53/CH53'] if r not in big]
pools={'IPC-1':R['cams']['CM42'],'IPC-2':[r for r in R['cams']['CD43'] if (r[3]-r[1])>12],'IPC-3':cy,'IPC-4':big,
       'AC':R['acdoors'],'IDS':R['dpi']}
out=[]
for pre,pool in pools.items():
    labs=[l for l in R['labels'] if (l[0].startswith(pre+'-') and (pre!='AC' or True)) and not l[0].startswith('IDS-AC')]
    if pre=='IDS': labs=[l for l in R['labels'] if l[0].startswith('IDS-') and not l[0].startswith('IDS-AC')]
    if pre=='AC': labs=[l for l in R['labels'] if l[0].startswith('AC-')]
    pairs=sorted([(math.dist((l[1],l[2]),ctr(r)),i,j) for i,l in enumerate(labs) for j,r in enumerate(pool)])
    ul,ur=set(),set()
    for d,i,j in pairs:
        if i in ul or j in ur: continue
        ul.add(i); ur.add(j); out.append({'label':labs[i][0],'at':ctr(pool[j]),'box':pool[j],'dist':round(d)})
    miss=[labs[i][0] for i in range(len(labs)) if i not in ul]
    print(pre,len(labs),'labels',len(pool),'symbols','unmatched labels',miss, 'far', [(o['label'],o['dist']) for o in out if o['dist']>70 and o['label'].startswith(pre)])
json.dump(out,open('matched.json','w'),indent=0)
