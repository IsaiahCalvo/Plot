import pymupdf, re, json, math, sys
d=pymupdf.open(sys.argv[1])
def col(c): return tuple(round(x,2) for x in c) if c else None
TYPES={((0.0,0.0,1.0),):'CY',((0.0,0.69,0.31),):'993',((0.0,0.44,0.75),):'AD34',((0.0,0.69,0.94),):'PIM',((1.0,1.0,0.0),):'INCM',((0.44,0.19,0.63),):'EXTRA'}
def inlegend(x,y): return (x>2220 and y<500) or (1850<x<2110 and y<560) or (2100<x and 700<y<800)
out={}
for pi,p in enumerate(d):
    syms=[]
    for g in p.get_drawings():
        f=col(g.get('fill')); r=g['rect']; w,h=r.width,r.height
        cx,cy=(r.x0+r.x1)/2,(r.y0+r.y1)/2
        if inlegend(cx,cy): continue
        t=None
        if f==(0,0,1) and 14<w<20 and abs(w-h)<2: t='CY'
        elif f==(0,0.69,0.31) and 14<w<20 and abs(w-h)<2: t='993'
        elif f==(0,0.44,0.75) and 13<w<17 and len(g['items'])==12: t='AD34'
        elif f==(0,0.69,0.94) and 40<w<46: t='PIM'
        elif f==(1,1,0) and w<20 and h<26: t='INCM'
        elif f==(0.44,0.19,0.63) and g.get('color') is None and 16<w<20: t='EXTRA'
        if t and not any(s['t']==t and abs(s['x']-cx)<3 and abs(s['y']-cy)<3 for s in syms):
            syms.append({'t':t,'x':cx,'y':cy})
    ws=p.get_text('words')
    lines={}
    for w in ws: lines.setdefault((w[5],w[6]),[]).append(w)
    labels=[]
    for v in lines.values():
        t=''.join(x[4] for x in v)
        x0=min(x[0] for x in v);y0=min(x[1] for x in v);x1=max(x[2] for x in v);y1=max(x[3] for x in v)
        cx,cy=(x0+x1)/2,(y0+y1)/2
        if inlegend(cx,cy): continue
        m=re.match(r'^(AD400_CY|AD400_993|AD34|PIM400|INCM|EXTRA_L|EXTRA_R)[-_]?(.+)$',t)
        if not m: continue
        k={'AD400_CY':'CY','AD400_993':'993','AD34':'AD34','PIM400':'PIM','INCM':'INCM','EXTRA_L':'EXTRA','EXTRA_R':'EXTRA'}[m[1]]
        labels.append({'t':k,'name':m[2].strip('-_ '),'x':cx,'y':cy})
    # greedy pairing
    pairs=[]
    for L in labels:
        for i,S in enumerate(syms):
            if S['t']==L['t']: pairs.append((math.hypot(L['x']-S['x'],L['y']-S['y']),id(L),i,L))
    pairs.sort(key=lambda a:a[0]); usedL=set(); usedS=set(); res=[]
    for dd,lid,i,L in pairs:
        if lid in usedL or i in usedS or dd>140: continue
        usedL.add(lid); usedS.add(i); res.append({**L,'sx':syms[i]['x'],'sy':syms[i]['y'],'d':round(dd)})
    unL=[L for L in labels if id(L) not in usedL]; unS=[s for i,s in enumerate(syms) if i not in usedS]
    from collections import Counter
    print('page',pi+1,'syms',Counter(s['t'] for s in syms),'labels',Counter(l['t'] for l in labels))
    print('  unmatched labels',[(l['t'],l['name'],round(l['x']),round(l['y'])) for l in unL])
    print('  unmatched syms',[(s['t'],round(s['x']),round(s['y'])) for s in unS])
    print('  far',[(r['name'],r['d']) for r in res if r['d']>60])
    out[pi+1]={'matched':res,'unL':unL,'unS':unS}
json.dump(out,open(sys.argv[2],'w'),indent=0)
