# Avon round 6, levelling (hub decision Nov 10): each plan picture is turned 5.2 degrees about the MDF tag's spot and
# every Device, pinned tag offset and the MDF label get the same turn. The MDF tag's spot itself does not move.
# White ground at the corners. Box, crop, scale and display are kept. North arrow turned to match.
# usage: level_apply.py <jobs root> <degrees> <plans folder>
import sys, json, math, subprocess, os, cv2, numpy as np
S='/tmp/claude-0/-home-user-plot/08031956-55ca-59d3-987a-30d741c4eb76/scratchpad'
root, deg, plans = sys.argv[1], float(sys.argv[2]), sys.argv[3]
env=dict(os.environ, PLOT_JOBS_ROOT=root)
def plot(*a):
    r=subprocess.run(['node','bin/plot.mjs',*a],cwd=S+'/w33',env=env,capture_output=True,text=True)
    try: d=json.loads(r.stdout)
    except Exception: raise SystemExit(r.stdout+r.stderr)
    if not d.get('ok'): raise SystemExit('FAILED '+' '.join(a)+' '+json.dumps(d)[:400])
    return d
BOX=(0.652,-1.496); PIN=30.824988773185993/3029
piv_in=(22.336000000000002, 6.506000000000001)          # the MDF tag's spot on B03 (the same pixel on all three floors)
piv_px=((piv_in[0]-BOX[0])/PIN,(piv_in[1]-BOX[1])/PIN)
t=math.radians(deg); c,s=math.cos(t),math.sin(t)
def turn(x,y,p=(0,0)):
    dx,dy=x-p[0],y-p[1]; return p[0]+dx*c+dy*s, p[1]-dx*s+dy*c
devs=plot('device','list','Avon')['result']
for n in (1,2,3):
    src=f'{plans}/plan-{n}-clean{"6" if n==1 else "5"}.jpg'
    g=cv2.imread(src,cv2.IMREAD_GRAYSCALE)
    M=cv2.getRotationMatrix2D(piv_px,deg,1.0)
    assert np.allclose(M@np.array([100.0,200.0,1.0]),turn(100,200,piv_px),atol=1e-6)
    o=cv2.warpAffine(g,M,(g.shape[1],g.shape[0]),flags=cv2.INTER_CUBIC,borderValue=255)
    out=f'{plans}/plan-{n}-level6.jpg'
    cv2.imwrite(out,cv2.cvtColor(o,cv2.COLOR_GRAY2BGR),[cv2.IMWRITE_JPEG_QUALITY,95])
    r=plot('sheet','plan','Avon',f'B0{n}','--file',out)['result']['plan']; print(n,r['file'],r['box'],r['drawingScale'],r['crop'])
plot('sheet','display','Avon','B01,B02,B03','--tone','color','--opacity','55','--contrast','45')
for d in devs:
    if d.get('sheet') not in ('B01','B02','B03'): continue
    x,y=turn(d['at'][0],d['at'][1],piv_in)
    plot('device','move','Avon',d['device'],'--to',f'{x:.3f},{y:.3f}')
for tag,(dx,dy) in {'ACP-2-01':(-0.2,-1.59),'ACP-2-02':(2.5,1.11),'ACP-2-03':(2.0,-0.09)}.items():
    x,y=turn(dx,dy); plot('device','tag','Avon',tag,'--at',f'{x:.2f},{y:.2f}')
x,y=turn(26.5,5.4,piv_in); plot('closet','spot','Avon','MDF','--sheet','B03','--label',f'{x:.2f},{y:.2f}')
for n in (1,2,3): plot('sheet','north','Avon',f'B0{n}','--deg',str(round((360-deg)%360,1)))
print('done')
