import json,re
W='/mnt/project-files/clickup-rebuilds/12-hillsdale/'
sym=json.load(open(W+'work/symbols.json'))
txt=open(W+'work/scope.txt').read()
rows=re.findall(r'\n(\S+) \n(1st|2nd|3rd) \n(Wireless lock|Wireless exit|Hardwired) \n(PIM400-\d+|—) \n(IDF \d) \n',txt)
BOX={1:(-2.61,-3.057,0.016355),2:(3.141,-1.224,0.017326),3:(-4.994,-6.335,0.019621)}
def at(pg,x,y):
    bx,by,k=BOX[pg]; return f"{bx+x*k:.3f},{by+y*k:.3f}"
drawn={}; pims={}
for pg,v in sym.items():
    pg=int(pg)
    for m in v['matched']:
        if m['t'] in ('CY','993','AD34'): drawn[m['name'].replace('-','').upper()]=(pg,m['sx'],m['sy'])
        if m['t']=='PIM': pims[int(m['name'])]=(pg,m['sx'],m['sy'])
pims[1]=(1,459,580)
special={'032C':(1,726,1003),'B106A':(1,1302,646),'032B':(1,710,956)}
out=[]; meta=[]
for name,fl,typ,pim,idf in rows:
    f={'1st':1,'2nd':2,'3rd':3}[fl]
    p=special.get(name) or drawn[name.replace('-','').upper()]
    assert p[0]==f,(name,p)
    t={'Wireless lock':'C1','Wireless exit':'C3','Hardwired':'A8'}[typ]
    if name in ('032C','B106A'): t='A11'
    out.append({'block':'CR','sheet':f'B0{f}','at':at(*p),'typical':t,'door':name})
    meta.append({'door':name,'floor':f,'typical':t,'pim':pim,'idf':idf})
for n in sorted(pims):
    pg,x,y=pims[n]; out.append({'block':'PIM','sheet':f'B0{pg}','at':at(pg,x,y),'oldTag':f'PIM400-{n}','closet':f'IDF {pg}'})
out.append({'block':'IC','sheet':'B01','at':at(1,726,948),'door':'110A','typical':'A12','description':'Main office entry intercom (INCM-2), linked to door 110A'})
IDF={1:(1033,421),2:(486,423),3:(592,558)}
acp={1:['AC62','AC12','AC12','AC12','AC12'],2:['AC43','AC12','AC12','AC12'],3:['AC43','AC12']}
for f,models in acp.items():
    for i,m in enumerate(models):
        x,y=IDF[f]; out.append({'block':'ACP','sheet':f'B0{f}','at':at(f,x+22+i*16,y+14),'model':m,'location':f'IDF {f}','closet':f'IDF {f}'})
json.dump(out,open(W+'work/devices.json','w'),indent=0)
json.dump(meta,open(W+'work/doors-meta.json','w'),indent=0)
print(len(out))
