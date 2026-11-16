import pymupdf as fitz, json
from PIL import Image, ImageOps
d=fitz.open('/mnt/project-files/clickup-rebuilds/13-englewood-parks/originals/cameras.pdf')
names={0:(27,'rink'),1:(58,'mackay-park'),2:(111,'mackay-office'),3:(116,'glenbrook'),4:(147,'garrett'),5:(151,'denning')}
out={}
for i,(x,n) in names.items():
  p=d[i]
  info=[f for f in p.get_image_info(xrefs=True) if f['xref']==x][0]
  bb=fitz.Rect(info['bbox'])
  im=Image.open(f'aer-{n}.png').convert('RGB'); im=ImageOps.flip(im)
  im.save(f'aerf-{n}.jpg',quality=90)
  nd=fitz.open(); np_=nd.new_page(width=bb.width,height=bb.height)
  np_.insert_image(np_.rect,filename=f'aerf-{n}.jpg')
  nd.save(f'/mnt/project-files/clickup-rebuilds/13-englewood-parks/plans/{n}.pdf')
  spans=[]
  for b in p.get_text('dict',clip=bb)['blocks']:
    for l in b.get('lines',[]):
      for s in l['spans']:
        t=s['text'].strip()
        if t: spans.append([t,round(s['bbox'][0]-bb.x0,1),round(s['bbox'][1]-bb.y0,1),round(s['bbox'][2]-bb.x0,1),round(s['bbox'][3]-bb.y0,1)])
  out[n]={'bbox':list(bb),'size':[bb.width,bb.height],'spans':spans}
json.dump(out,open('/mnt/project-files/clickup-rebuilds/13-englewood-parks/work-spans.json','w'),indent=1)
for n,v in out.items():
  print(n,[round(z) for z in v['size']]); [print('   ',s) for s in v['spans']]
