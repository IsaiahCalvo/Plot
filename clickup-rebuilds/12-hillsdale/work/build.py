import json,re,sys
W='/mnt/project-files/clickup-rebuilds/12-hillsdale/'
sym=json.load(open(W+'work/symbols.json'))
txt=open(W+'work/scope.txt').read()
# parse scope schedule rows
rows=re.findall(r'\n(\S+) \n(1st|2nd|3rd) \n(Wireless lock|Wireless exit|Hardwired) \n(PIM400-\d+|—) \n(IDF \d) \n',txt)
scope={r[0]:{'floor':{'1st':1,'2nd':2,'3rd':3}[r[1]],'type':r[2],'pim':r[3],'idf':r[4]} for r in rows}
print('scope doors',len(scope))
drawn={}
for pg,v in sym.items():
    for m in v['matched']:
        if m['t'] in ('CY','993','AD34'):
            drawn[m['name']]=(int(pg),m['t'],m['sx'],m['sy'])
norm=lambda s:s.replace('-','').upper()
sn={norm(k):k for k in scope}; dn={norm(k):k for k in drawn}
print('in scope not drawn',[sn[k] for k in sn if k not in dn])
print('drawn not in scope',[dn[k] for k in dn if k not in sn])
for k in sn:
    if k in dn:
        s=scope[sn[k]]; d=drawn[dn[k]]
        exp={'Wireless lock':'CY','Wireless exit':'993','Hardwired':'AD34'}[s['type']]
        if d[1]!=exp or d[0]!=s['floor']: print('mismatch',sn[k],s,d[:2])
