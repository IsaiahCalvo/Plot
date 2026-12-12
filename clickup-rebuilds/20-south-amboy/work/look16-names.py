# South Amboy look pass 16: white Wipeouts and retyped names for B01, B02 and B03, measured in the backdrop's own pixels
# (plans-ms-hs-bg6.pdf picture, 7492 x 6421) against the customer's Survey picture (ms-hs-wireless-lock-layout.pdf).
# usage: names.py <jobs root> [only-key]     Runs `plot shape wipeout` and `plot shape text` for each entry.
import sys, json, subprocess, os, math
from PIL import ImageFont
W33='/tmp/claude-0/-home-user-plot/08031956-55ca-59d3-987a-30d741c4eb76/scratchpad/w33'
K={'B01':63.85227272727271/7492,'B02':63.852290486170396/7492,'B03':42.56818181818181/7492}
ORG={'B01':(-17.39793181818181,-2.9690454545454497),'B02':(-30.32228542381972,-5.159096849970266),'B03':(2.708939393939395,-14.326893939393935)}
F='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
def adv(t): return ImageFont.truetype(F,1000).getlength(t)/1000      # advance in em (stands in for Verdana Bold)
def v(sheet,x,y): ox,oy=ORG[sheet]; return (ox+x*K[sheet],oy+y*K[sheet])
def run(root,*a):
    r=subprocess.run(['node','bin/plot.mjs',*a],cwd=W33,env=dict(os.environ,PLOT_JOBS_ROOT=root),capture_output=True,text=True)
    ok='"ok": true' in r.stdout
    if not ok: print('FAIL',a,r.stdout[:300],r.stderr[:200])
    return ok
# entry: key, sheet, text, baseline start (bg px), width along the baseline (bg px), rot (deg clockwise), wipe (box x0,y0,x1,y1 or None -> made from the text), cap (px, for a made box)
E=[]
def name(key,sheet,text,x,y,w,rot=0,wipe='auto',cap=None,m=4,ext=(0,0,0,0)): E.append(dict(key=key,sheet=sheet,text=text,x=x,y=y,w=w,rot=rot,wipe=wipe,cap=cap,m=m,ext=ext))
def wipe(key,sheet,box): E.append(dict(key=key,sheet=sheet,text=None,wipe=box))
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'names-list.py')).read())
def main():
    root=sys.argv[1]; only=sys.argv[2:] 
    for e in E:
        if only and e['key'] not in only: continue
        s=e['sheet']; k=K[s]
        if e['wipe'] is not None:
            if e['wipe']=='auto':
                th=math.radians(e['rot']); al=(math.cos(th),math.sin(th)); up=(math.sin(th),-math.cos(th)); m=e['m']; cap=e['cap']
                P=(e['x'],e['y']); L=e['w']
                l,r,dn,upx=e['ext']; pts=[(P[0]+al[0]*a+up[0]*b,P[1]+al[1]*a+up[1]*b) for a,b in ((-m-l,-m-dn),(L+m+r,-m-dn),(L+m+r,cap+m+upx),(-m-l,cap+m+upx))]
            else:
                if len(e['wipe'])==4: x0,y0,x1,y1=e['wipe']; pts=[(x0,y0),(x1,y0),(x1,y1),(x0,y1)]
                else: pts=list(zip(e['wipe'][0::2],e['wipe'][1::2]))      # an outline: x,y, x,y, ...
            run(root,'shape','wipeout','South Amboy',s,'--points',' '.join('%.3f,%.3f'%v(s,*p) for p in pts),'--color','paper')
        if e['text']:
            em=e['w']/adv(e['text']); pt=em*k*72; s_in=pt/72
            bx,by=v(s,e['x'],e['y'])
            # the Text box: top left is the baseline start less the pad and the ascent, turned about the box's middle by Plot
            PADX,PADY=5/96,4/96; asc=PADY+0.925*s_in
            base=['shape','text','South Amboy',s,'--text',e['text'],'--size','%.2f'%pt,'--color','737373','--bold','--font','verdana']
            if e['rot']: base+=['--rotate',str(e['rot']%360)]
            # Plot prints the words from the first letter's baseline and turns them about that point (print-lifted-text.ts):
            # baseline start = box top left + (pad x, pad y + 0.925 x size)
            at='%.3f,%.3f'%(bx-PADX,by-asc)
            run(root,*base,'--at',at); print(e['key'],s,e['text'],'at',at,'pt %.2f'%pt,'rot',e['rot'])
def last(root,sheet):
    b=json.load(open(root+'/South Amboy/South Amboy Public Schools.plt'))
    for sec in b['sections']:
        for sh in sec.get('sheets',[]):
            if sh['id']==sheet.replace('B0','B'): return sh['shapes'][-1]
main()
