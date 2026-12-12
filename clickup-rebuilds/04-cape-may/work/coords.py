import json, math
from PIL import Image, ImageDraw
meta=json.load(open('plans-meta.json')); marks=json.load(open('marks.json'))
box={1:(0.548,4.219),2:(0.367,4.272),3:(0.261,4.485)}  # filled below from sheet plan replies
PI=0.022727
pagefloor={2:1,3:2,4:3,5:1,6:2,7:3,8:1}
kind={40:'reader',11:'duress',45:'CM42',22:'CF83',47:'CY53',33:'CD53',35:'CB62',37:'CH53'}
out=[]
for m in marks:
    f=pagefloor[m['page']]; mt=meta['floor%d'%f]
    x=m['u']*mt['W']; y=m['v']*mt['H']
    X=(mt['W']-x-mt['rx0']); Y=(mt['H']-y-mt['ry0'])
    px,py=X*mt['S'],Y*mt['S']
    sx=box[f][0]+px*PI; sy=box[f][1]+py*PI
    o=dict(floor=f,kind=kind[m['xref']],img=(round(X),round(Y)),at=[round(sx,2),round(sy,2)],page=m['page'])
    if m.get('cen'):
        # heading in page space from apex to wedge middle, then turned 180
        ax,ay=m['page_pt']; cx,cy=m['cen']
        h=math.degrees(math.atan2(cx-ax,-(cy-ay)))  # 0 = up, 90 = right
        o['heading']=round((h+180)%360)
    out.append(o)
# merge CY53 twin wedges
res=[];seen=set()
for i,o in enumerate(out):
    if o['kind']=='CY53':
        key=(o['floor'],)
        if key in seen: continue
        seen.add(key)
    res.append(o)
json.dump(res,open('coords.json','w'),indent=0)
for f in (1,2,3):
    im=Image.open('../plans/floor%d-turned.png'%f).convert('RGB'); d=ImageDraw.Draw(im)
    for i,o in enumerate(res):
        if o['floor']!=f: continue
        x,y=o['img']; col={'reader':'orange','duress':'red'}.get(o['kind'],'blue')
        d.ellipse((x-6,y-6,x+6,y+6),outline=col,width=3); d.text((x+8,y-14),str(i),fill=col)
    im.save('ids-floor%d.png'%f)
for i,o in enumerate(res): print(i,o)
