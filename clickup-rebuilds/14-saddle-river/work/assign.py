import json,re,math
spk=json.load(open('/tmp/claude-0/sr/spk-words.json'))
NUM=re.compile(r'^\[?([A-Z]-\d{3}[A-Z]?|\d{3}[A-Z]?|[A-Z]\d{2}[A-Z]?)\]?\|?$')
CIRC=re.compile(r'^P\d|^\d?[A-Z]-?\d+$')
for i,s in enumerate(spk):
    W=s['words']; cands=[]
    for t,x,y,w,h in W:
        m=NUM.match(t)
        if not m: continue
        num=m.group(1)
        if re.match(r'^P\d',num): continue
        cx=x+w/2
        # name words just above the number box
        above=[(tt,xx) for tt,xx,yy,ww,hh in W if 6<=y-yy<=34 and abs((xx+ww/2)-cx)<110 and re.search(r'[a-z]{2}',tt) and not CIRC.match(tt)]
        if not above: continue
        above.sort(key=lambda a:a[1])
        name=' '.join(a[0] for a in above).strip(' |_-—=')
        d=math.hypot(cx-s['rx'], y-s['ry'])
        cands.append((d,name,num))
    cands.sort()
    s['room']=cands[0][1:] if cands else None
    s['alts']=cands[1:3]
    print(i,s['page'],s['model'],s['room'],[c[1:] for c in cands[1:3]])
json.dump(spk,open('/tmp/claude-0/sr/spk-rooms.json','w'))
