# Clean plan per school (the placed plan picture) and Device rows: label->target by assignment, closet by the notes.
import pymupdf as fitz, json, re, io, math
import numpy as np
from scipy.optimize import linear_sum_assignment
from PIL import Image, ImageOps
d=fitz.open('../originals/design-verkada.pdf'); S=json.load(open('spots-raw.json'))
SCH=['BES','CMS','NES','PSJMS','SHS','WHS']
out=[]
for s in S:
    i=s['page']; p=d[i]; R=fitz.Rect(s['R'])
    pix=fitz.Pixmap(d,s['xref'])
    if pix.alpha: pix=fitz.Pixmap(pix,0)
    im=Image.frombytes('RGB' if pix.n==3 else 'L',(pix.width,pix.height),pix.samples)
    if s['flip']: im=ImageOps.flip(im)
    b=io.BytesIO(); im.convert('RGB').save(b,'JPEG',quality=88)
    n=fitz.open(); q=n.new_page(width=R.width,height=R.height); q.insert_image(q.rect,stream=b.getvalue()); n.save(f'plan-{i}.pdf',deflate=True)
    q.get_pixmap(dpi=24).save(f'plan-{i}.png')
    labs=[(t,pt) for t,pt in s['es'] if R.contains(fitz.Point(pt))]
    T=s['targets']
    C=np.array([[math.dist(pt,tg) for tg in T] for _,pt in labs])
    r,c=linear_sum_assignment(C)
    notes=[l for l in p.get_text().split('\n') if re.match(r'.*Sensors \d+-\d+ \(\d+\) to ',l)]
    rng=[(int(a),int(b),cl) for a,b,cl in (re.search(r'Sensors (\d+)-(\d+) \(\d+\) to ([A-Z]+-IDF-\d+)',l).groups() for l in notes)]
    def closet(n):
        for a,b2,cl in rng:
            if a<=n<=b2: return cl
    sens=[]
    for li,ti in zip(r,c):
        t=labs[li][0]; n=int(t.split('-')[-1]); x,y=T[ti]
        sens.append(dict(tag=t,n=n,u=round((x-R.x0)/R.width,4),v=round((y-R.y0)/R.height,4),closet=closet(n),dist=round(C[li,ti])))
    idf=[]
    for t,pt in s['idfLabels']:
        g=min(s['idfs'],key=lambda c2:math.dist(c2,pt))
        idf.append(dict(name=t,u=round((g[0]-R.x0)/R.width,4),v=round((g[1]-R.y0)/R.height,4)))
    fh=sorted({t for t,pt in s['es'] if not R.contains(fitz.Point(pt)) and int(t.split('-')[-1])>max(x['n'] for x in sens)})
    out.append(dict(page=i,school=s['title'][0],code=SCH[i],sensors=sorted(sens,key=lambda x:x['n']),idfs=idf,fieldHouse=fh))
    print(i,len(sens),max(x['dist'] for x in sens),[x['tag'] for x in sens if not x['closet']],fh)
json.dump(out,open('spots.json','w'),indent=1)
