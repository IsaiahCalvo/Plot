# Closets, panels and design chains for "Somers Point". Reads device list JSON on stdin; prints commands.
import json,sys,shlex
devs=json.load(sys.stdin)['result']
boxes={'B01':[1.337,0.327,0.014545],'B02':[-0.394,-1.522,0.01653],'B03':[-1.732,-0.904,0.016544]}
def s(sh,x,y): bx,by,pi=boxes[sh]; return f"{bx+x*pi:.3f},{by+y*pi:.3f}"
J='Somers Point'; P='node bin/plot.mjs'
def q(*a): return P+' '+' '.join(shlex.quote(str(x)) for x in a)+" | grep -E 'error'"
gw={}; door={}
for d in devs:
    loc=(d.get('fields') or {}).get('location','')
    if d['typical']=='M17': gw[(d['sheet'],int(loc.split('-')[1]))]=d['device']
    if d['typical']=='A8': door[(d['sheet'],loc)]=d['device']
closets=[ # name, building, floor, sheet, pt, room, [(model, gwe list or door list)]
 ('IDF-1','Jordan Road School',1,'B01',(171,846),'Switch Room near 243',[('AC12',[1,2,3,4]),('AC12',[5,6,7]),('AC42',['EXT-E-1','EXT-E-2','EXT-N-1'])]),
 ('IDF-2','Jordan Road School',1,'B01',(468,846),'Switch Room near 123',[('AC12',[30,8,9,10]),('AC12',[11,12,13,14]),('AC12',[16,15,17,18]),('AC42',['EXT-E-3','EXT-N-2','EXT-N-3','EXT-N-4']),('AC42',['EXT-N-5','EXT-N-6','EXT-E-4','EXT-N-9'])]),
 ('IDF-3','Jordan Road School',1,'B01',(1044,1089),'Switch Room near 135',[('AC12',[19,20,21,22]),('AC12',[23,24,25,26]),('AC12',[27,28,29]),('AC42',['EXT-N-7','EXT-E-5','INT-E-1','INT-E-2']),('AC42',['EXT-E-6','EXT-E-7','EXT-N-8'])]),
 ('IDF-1','Dawes Avenue School',1,'B02',(1422,909),'Near Toilets by 2nd Gr 101 (TBD)',[('AC12',[1,2,3,4]),('AC12',[5,6,7,8]),('AC12',[9,10,11,12]),('AC12',[13,14,15]),('AC42',['EXT-E-1','EXT-E-2','EXT-E-3','EXT-E-4']),('AC42',['EXT-E-5','EXT-E-6','EXT-N-1','EXT-N-2']),('AC42',['EXT-N-3','EXT-N-4','EXT-N-5','EXT-N-6']),('AC42',['EXT-N-7','EXT-N-8','INT-E-1'])]),
 ('IDF-2','Dawes Avenue School',2,'B03',(1470,900),'Second floor (TBD)',[('AC12',[16,17,18,19]),('AC12',[20,21,22,23])]),
]
def doorloc(n): return n
out=[]
acp=0
for name,bld,fl,sh,(x,y),room,panels in closets:
    out.append(q('closet','add',J,'--floor',fl,'--name',name,'--building',bld,'--room',room,'--backbone','existing'))
    out.append(q('closet','spot',J,name,'--sheet',sh,'--at',s(sh,x,y)))
    out.append(q('closet','wall',J,name,'--network','others','--rack','none'))
    for i,(model,members) in enumerate(panels):
        acp+=1; tag=f'ACP-{fl}-{acp:02d}'
        out.append(q('device','add',J,'--block','ACP','--sheet',sh,'--at',s(sh,x+40+22*i,y-30),'--closet',name,'--model',model,'--location',f'{name} ({bld})'))
        out.append(('PANEL',tag,sh,model,members,name))
print(json.dumps({'cmds':[c for c in out if isinstance(c,str)],'panels':[c[1:] for c in out if not isinstance(c,str)],'gw':{f'{k[0]}:{k[1]}':v for k,v in gw.items()},'door':{f'{k[0]}:{k[1]}':v for k,v in door.items()}}))
