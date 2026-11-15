import pymupdf as fitz, json, re, sys
from collections import Counter
d=fitz.open('/mnt/project-files/clickup-rebuilds/08-kent-place/originals/design.pdf')
out={}
for pi in range(3):
  p=d[pi]
  words=[]
  for b in p.get_text('dict')['blocks']:
    for l in b.get('lines',[]):
      t=''.join(s['text'] for s in l['spans']).strip()
      if re.match(r'^(MS-EXT|EXT|INT-FE|INT|AC-D|Intercom)[ -]*\d+|^AC-D', t):
        bb=l['bbox']; words.append({'t':t,'bbox':[round(v,1) for v in bb],'size':round(l['spans'][0]['size'],1),'color':'%06x'%l['spans'][0]['color'], 'dir':l['dir']})
  dr=[]
  for g in p.get_drawings():
    r=g['rect']
    if r.width>60 or r.height>60: continue
    f=g.get('fill'); c=g.get('color')
    dr.append({'r':[round(r.x0,1),round(r.y0,1),round(r.x1,1),round(r.y1,1)],'fill':'%02x%02x%02x'%tuple(int(v*255) for v in f) if f else None,'stroke':'%02x%02x%02x'%tuple(int(v*255) for v in c) if c else None})
  out[pi+1]={'words':words,'drawings':dr}
  print('page',pi+1,len(words),'tags',len(dr),'small drawings')
  print(Counter((x['fill'],x['stroke']) for x in dr).most_common(25))
json.dump(out,open('raw.json','w'))
