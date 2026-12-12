import json
from PIL import Image, ImageDraw, ImageFont
spk=json.load(open('/tmp/claude-0/sr/spk-rooms.json'))
f=ImageFont.load_default(size=34) if hasattr(ImageFont,'load_default') else None
tiles={0:[(600,800,1600,1800)],1:[(450,300,2250,1350),(2100,300,3900,1350),(1500,1250,3300,2450)],2:[(450,1000,2200,2100),(2100,1000,3850,2100)]}
for p,ts in tiles.items():
    im=Image.open(f'/tmp/claude-0/sr/clean{p}.png').convert('RGB'); d=ImageDraw.Draw(im)
    for i,s in enumerate(spk):
        if s['page']!=p: continue
        x,y=s['rx'],s['ry']; d.ellipse((x-14,y-14,x+14,y+14),outline=(255,0,0),width=5)
        d.text((x+16,y-40),str(i),fill=(255,0,0),font=f)
    for k,t in enumerate(ts):
        c=im.crop(t); c=c.resize((c.width*7//10,c.height*7//10)); c.save(f'/tmp/claude-0/sr/t{p}{k}.png')
