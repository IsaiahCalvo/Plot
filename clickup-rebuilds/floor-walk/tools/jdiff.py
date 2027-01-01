import json,sys
a=json.load(open(sys.argv[1])); b=json.load(open(sys.argv[2]))
out=[]
def walk(x,y,p):
    if len(out)>40: return
    if type(x)!=type(y): out.append((p,str(x)[:120],str(y)[:120])); return
    if isinstance(x,dict):
        for k in set(x)|set(y):
            if k not in x or k not in y: out.append((p+'/'+k, str(x.get(k))[:120], str(y.get(k))[:120]))
            else: walk(x[k],y[k],p+'/'+k)
    elif isinstance(x,list):
        if len(x)!=len(y): out.append((p,'len %d'%len(x),'len %d'%len(y)))
        for i,(u,v) in enumerate(zip(x,y)): walk(u,v,p+'/%d'%i)
    elif isinstance(x,str) and len(x)>500:
        if x!=y: out.append((p,'bigstr len %d'%len(x),'len %d'%len(y)))
    elif x!=y: out.append((p,x,y))
walk(a,b,'')
for o in out: print(o)
