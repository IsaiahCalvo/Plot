import pymupdf as fitz, json, numpy as np, sys
W='/mnt/project-files/clickup-rebuilds/23-cpc-high-point/'
p=fitz.open(W+'originals/lens-design.pdf')[0]; R=json.load(open(W+'work/reg.json'))
def k(c): return tuple(round(x,2) for x in c) if c else ()
KIND={((1.0,0.0,0.0),(0.0,0.0,0.0)):'outdoor',((0.0,0.0,1.0),(0.0,0.0,1.0)):'indoor',((0.0,0.0,1.0),(0.0,0.0,0.0)):'indoor',
      ((0.92,0.44,0.05),(0.0,0.12,0.38)):'button',((1.0,0.0,0.0),()):'redfill'}
items=[]
for d in p.get_drawings():
    kd=KIND.get((k(d.get('fill')),k(d.get('color'))))
    if not kd: continue
    r=d['rect']
    if r.x0>2150 and r.y0<260: continue   # legend
    items.append((kd,(r.x0+r.x1)/2,(r.y0+r.y1)/2,r.width,r.height))
words=[(w[4],(w[0]+w[2])/2,(w[1]+w[3])/2) for w in p.get_text('words') if w[4].startswith(('ST-','IPB'))]
out=[]
for kd,x,y,w,h in items:
    # building whose clip (grown 40pt) holds it
    best=None
    for b,v in R.items():
        c=v['clip']; g=40
        if c[0]-g<=x<=c[2]+g and c[1]-g<=y<=c[3]+g:
            dx=max(c[0]-x,0,x-c[2]); dy=max(c[1]-y,0,y-c[3]); dd=dx+dy
            if best is None or dd<best[0]: best=(dd,b)
    if not best: print('no bldg',kd,x,y,w,h); continue
    b=best[1]; v=R[b]; M=np.array(v['M'])
    px=((x-v['clip'][0])*v['zd'],(y-v['clip'][1])*v['zd'])
    ax,ay=M@np.array([px[0],px[1],1.0]); ax/=v['za']; ay/=v['za']
    lab=min(words,key=lambda t:(t[1]-x)**2+(t[2]-y)**2)
    out.append({'kind':kd,'bldg':b,'page':v['page'],'design':[round(x),round(y)],'size':[round(w),round(h)],'at':[round(ax,1),round(ay,1)],'label':lab[0],'labd':round(((lab[1]-x)**2+(lab[2]-y)**2)**.5)})
for o in out: print(o)
json.dump(out,open(W+'work/symbols.json','w'),indent=0)
