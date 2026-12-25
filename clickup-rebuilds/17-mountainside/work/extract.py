import pymupdf as fitz, json, sys
D='/mnt/project-files/clickup-rebuilds/17-mountainside/originals/diagram.pdf'
doc=fitz.open(D)
def k(c): return tuple(round(x,2) for x in c) if c else ()
KIND={((1.0,1.0,0.0),(0.0,0.0,0.0)):'single',((0.0,0.69,0.31),(0.0,0.0,0.0)):'double',
 ((1.0,0.6,0.2),(0.0,0.0,0.0)):'hub',((0.0,0.4,1.0),(0.0,0.0,0.0)):'motion',
 ((0.93,0.0,0.0),(0.0,0.0,0.0)):'videomotion',((1.0,0.0,0.4),()):'siren'}
out={}
for p in doc:
    # legend area: page 0 y>650 ; page 1 x>540 (rotated legend at right)
    leg=(lambda r: r.y0>650) if p.number==0 else (lambda r: r.x0>525)
    groups={}
    for d in p.get_drawings():
        kind=KIND.get((k(d.get('fill')),k(d.get('color'))))
        if not kind: continue
        r=fitz.Rect(d['rect'])
        if leg(r): continue
        gs=groups.setdefault(kind,[])
        hit=[g for g in gs if fitz.Rect(g.x0-3,g.y0-3,g.x1+3,g.y1+3).intersects(r)]
        if hit:
            m=hit[0]
            for h in hit[1:]: m|=h; gs.remove(h)
            m|=r
        else: gs.append(r)
    # keypads are images 16x16
    kp=[]
    for im in p.get_images():
        if im[2]==16:
            for r in p.get_image_rects(im[0]):
                if leg(r): continue
                h=[g for g in kp if fitz.Rect(g.x0-2,g.y0-2,g.x1+2,g.y1+2).intersects(r)]
                if h: h[0]|=r
                else: kp.append(fitz.Rect(r))
    groups['keypad']=kp
    big=[im for im in p.get_images() if im[2]>100][0]
    out[p.number]={'plan':[list(p.get_image_rects(big[0])[0]), big[2], big[3], big[0]],
      'items':{kk:[[round((g.x0+g.x1)/2,1),round((g.y0+g.y1)/2,1),round(g.width,1),round(g.height,1)] for g in v] for kk,v in groups.items()}}
    print(p.number,{kk:len(v) for kk,v in groups.items()})
json.dump(out,open(sys.argv[1],'w'),indent=1)
