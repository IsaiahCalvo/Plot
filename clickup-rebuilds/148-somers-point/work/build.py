# Builds job "Somers Point" from design.pdf positions (pos.json from ext.py). Prints shell commands.
import json,shlex,math,sys
pos=json.load(open(sys.argv[1]))   # page -> gwe/doors in page points
boxes=json.load(open(sys.argv[2])) # sheet -> [bx,by,pi]
J="Somers Point"; P="node bin/plot.mjs"
def q(a): return ' '.join(shlex.quote(str(x)) for x in a)
def s(sheet,x,y):
    bx,by,pi=boxes[sheet]; return f"{bx+x*pi:.3f},{by+y*pi:.3f}"
pages={'B01':'1','B02':'2','B03':'3'}
lockcount={'B01':61,'B02':38,'B03':25}
cmds=[]
for sh,pg in pages.items():
    g=pos[pg]['gwe']; keys=sorted(g,key=int); n=len(keys); L=lockcount[sh]
    # locks per GWE: spread L over n gateways
    per=[L//n+(1 if i<L%n else 0) for i in range(n)]
    for k,c in zip(keys,per):
        x,y=g[k][0]
        cmds.append([ 'device','add',J,'--block','GW','--sheet',sh,'--typical','library:M17','--at',s(sh,x,y),'--location',f'GWE-{k}'])
        ats=[]
        for j in range(c):
            a=2*math.pi*j/c+0.6; r=38   # about 15 ft from the gateway, inside its 25 ft reach
            ats+=['--at',s(sh,x+r*math.cos(a),y+r*math.sin(a))]
        cmds.append(['device','add',J,'--block','D','--sheet',sh,'--typical','library:C3']+ats+['--location',f'Classroom door near GWE-{k}'])
    for name,pts in sorted(pos[pg]['doors'].items()):
        x,y=pts[0]
        new='-N-' in name
        cmds.append(['device','add',J,'--block','D','--sheet',sh,'--typical','library:A8','--at',s(sh,x,y),'--location',name.title().replace('Ext','Ext.')])
        cmds.append(['#door',name,'new' if new else 'existing'])
for c in cmds:
    print(('# '+q(c[1:])) if c[0]=='#door' else (P+' '+q(c)+" | grep -E 'error'"))
