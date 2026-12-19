# Clean plan picture per site, as the Visio design page shows it: Old Tappan's picture is cropped
# (ImgOffset/ImgWidth) and turned 180; Demarest's camera-plan marks (coloured cones, legend) are whited out.
import json,sys
from PIL import Image
S,W=sys.argv[1],sys.argv[2]
sp=json.load(open(W+'/spots.json'))
for site,v in sp.items():
    im=Image.open(S+'/x/visio/media/'+v['img'].split('/')[-1]).convert('RGB')
    if site=='oldtappan':
        IW,IH,ox,oy,w,h=38.06207752662748,25.38048533252841,-2.162613586429756,-3.46018173828762,23.78874945072739,17.73343140872405
        X,Y=im.size
        box=(round(-ox/IW*X),round((1-(h-oy)/IH)*Y),round((w-ox)/IW*X),round((1+oy/IH)*Y))
        im=im.crop(box).rotate(180)
    if site=='demarest':
        px=im.load(); X,Y=im.size
        for y in range(Y):
            for x in range(X):
                r,g,b=px[x,y]
                if max(r,g,b)-min(r,g,b)>60: px[x,y]=(255,255,255)
        for y in range(int(Y*0.84),Y):
            for x in range(0,int(X*0.16)): px[x,y]=(255,255,255)
    im.save(f'{W}/plan-{site}.png')
    print(site,im.size)
