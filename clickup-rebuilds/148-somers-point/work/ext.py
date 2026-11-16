import fitz,json,re,sys
d=fitz.open('/mnt/project-files/clickup-rebuilds/148-somers-point/originals/design.pdf')
out={}
for i in range(3):
  p=d[i]
  stars=[]
  for g in p.get_drawings():
    f=g.get('fill'); r=g['rect']
    if f and tuple(round(x,2) for x in f)==(1.0,0.0,0.0) and 25<r.width<45 and r.x0<1950: stars.append(((r.x0+r.x1)/2,(r.y0+r.y1)/2))
  words=[(w[4],(w[0]+w[2])/2,(w[1]+w[3])/2) for w in p.get_text('words')]
  gwe={}
  for t,x,y in words:
    m=re.fullmatch(r'GWE-(\d+)',t)
    if m and x<1950 and y>250:
      # nearest star
      s=min(stars,key=lambda s:(s[0]-x)**2+(s[1]-y)**2) if stars else (x,y)
      if (s[0]-x)**2+(s[1]-y)**2<60**2: gwe.setdefault(int(m.group(1)),[]).append((round(s[0]),round(s[1])))
  doors={}
  for t,x,y in words:
    m=re.fullmatch(r'(EXT|Ext|Int|INT)-([EN])-(\d+)',t)
    if m and x<1950 and y>250: doors.setdefault(t.upper(),[]).append((round(x),round(y)))
  out[i+1]={'stars':len(stars),'gwe':gwe,'doors':doors}
json.dump(out,open('/tmp/claude-0/g148/pos.json','w'),indent=0)
for k,v in out.items(): print(k,v['stars'],len(v['gwe']),sorted(v['gwe']),len(v['doors']),sorted(v['doors']))
