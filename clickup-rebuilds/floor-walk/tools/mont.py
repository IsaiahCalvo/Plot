# mont.py outdir -> montage.png: each sheet's desk (left) and pdf (right)
import sys,glob,os
from PIL import Image, ImageDraw
sys.path.insert(0,'/tmp/claude-0/walk/bin'); from box import deskbox
d=sys.argv[1]; rows=[]
for f in sorted(glob.glob(d+'/desk-B*.png')):
    s=os.path.basename(f)[5:-4]; p=d+f'/pdf75-{s}.png'
    if not os.path.exists(p): continue
    P=Image.open(p).convert('RGB'); D=Image.open(f).convert('RGB').crop(deskbox(f,P.width/P.height))
    W=620; H=int(W*P.height/P.width)
    row=Image.new('RGB',(2*W+10,H+14),'white'); row.paste(D.resize((W,H)),(0,14)); row.paste(P.resize((W,H)),(W+10,14))
    ImageDraw.Draw(row).text((4,1),s+'  desk | pdf',fill='red'); rows.append(row)
for i in range(0,len(rows),3):
    chunk=rows[i:i+3]; out=Image.new('RGB',(chunk[0].width,sum(r.height for r in chunk)),'white'); y=0
    for r in chunk: out.paste(r,(0,y)); y+=r.height
    out.save(d+f'/mont{i//3}.png'); print(d+f'/mont{i//3}.png')
