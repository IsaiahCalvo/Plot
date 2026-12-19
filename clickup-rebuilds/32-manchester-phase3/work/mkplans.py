import sys
from PIL import Image, ImageFilter, ImageDraw
S=sys.argv[1]; W=sys.argv[2]
K=4
geo={'lower':(15.9375,4.28951,8.875,7.92098,'image1.bmp'),'upper':(16.0,4.25,8.86812,7.83694,'image2.bmp')}
def topx(name,X,Y):
    px,py,w,h,f=geo[name]; im=Image.open(S+'/j32/vsdx/visio/media/'+f)
    return ((X-(px-w/2))/w*im.size[0], ((py+h/2)-Y)/h*im.size[1])
pts={'lower':{'D7 strike':(14.750,6.190),'D7 rdr':(14.683,6.310),'LEB':(14.989,5.611),'TV NDEB':(15.246,4.371),'CY rdr':(15.442,3.815),'CY strike':(15.412,3.654),'T1':(15.433,2.567),'T2':(15.762,2.625),'AD a':(12.062,2.180),'AD b':(12.188,2.153),'AD c':(12.062,1.993),'D16 strike':(12.557,4.034),'D16 rdr':(12.490,4.154),'GWE-4':(14.897,5.541),'GWE-5':(15.147,4.353),'GWE-6':(15.616,2.494),'PIM3':(12.398,2.445),'TR2':(15.61,2.62),'TR1':(12.00,1.88)},
'upper':{'Stage a':(16.802,6.674),'Stage b':(17.861,7.052),'NDE-1':(15.535,2.507),'NDE-2':(15.864,2.565),'NDE-3':(16.973,2.465),'NDE-4':(17.132,2.465),'NDE-5':(17.428,2.462),'NDE-6':(18.171,2.438),'NDE-7':(18.329,2.438),'MO strike':(17.831,4.307),'MO rdr':(17.815,4.219),'MOB a':(17.125,4.687),'MOB b':(17.342,4.744),'PIM1':(16.689,6.858),'PIM2':(17.836,5.181),'GWE-3':(18.377,2.317),'GWE-2':(17.285,2.317),'GWE-1':(15.752,2.379),'TR':(17.50,4.63)}}
import json
out={}
for name in geo:
    f=geo[name][4]; im=Image.open(S+'/j32/vsdx/visio/media/'+f).convert('L')
    big=im.resize((im.size[0]*K,im.size[1]*K),Image.LANCZOS).filter(ImageFilter.UnsharpMask(3,150,2))
    big=big.point(lambda v:0 if v<110 else (255 if v>200 else v))
    big.convert('RGB').save(W+'/'+name+'.png')
    an=big.convert('RGB'); d=ImageDraw.Draw(an)
    out[name]={}
    for k,(X,Y) in pts[name].items():
        x,y=topx(name,X,Y); out[name][k]=(round(x,1),round(y,1))
        d.ellipse((x*K-9,y*K-9,x*K+9,y*K+9),outline=(255,0,0),width=3); d.text((x*K+12,y*K-8),k,fill=(255,0,0))
    an.save(S+'/j32s/'+name+'-an.png')
    print(name,im.size,big.size)
json.dump(out,open(S+'/j32s/pts.json','w'),indent=1); print(json.dumps(out))
