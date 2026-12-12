# Level trial: rotate each Avon plan picture about the MDF tag's spot and give every Device the same turn.
import sys, json, math, subprocess, os, cv2, numpy as np
S='/tmp/claude-0/-home-user-plot/08031956-55ca-59d3-987a-30d741c4eb76/scratchpad'
root, deg, apply = sys.argv[1], float(sys.argv[2]), sys.argv[3]=='apply'
env=dict(os.environ, PLOT_JOBS_ROOT=root)
def plot(*a):
    r=subprocess.run(['node','bin/plot.mjs',*a],cwd=S+'/w33',env=env,capture_output=True,text=True)
    try: return json.loads(r.stdout)
    except Exception: raise SystemExit(r.stdout+r.stderr)
BOX=(0.652,-1.496); PIN=0.010177
piv_in=(21.430479166666668+1.811041666666668/2, 6.280200000000001+0.4516000000000009/2)
piv_px=((piv_in[0]-BOX[0])/PIN,(piv_in[1]-BOX[1])/PIN)
t=math.radians(deg); c,s=math.cos(t),math.sin(t)
def turn(x,y,p):
    dx,dy=x-p[0],y-p[1]; return p[0]+dx*c+dy*s, p[1]-dx*s+dy*c
print('pivot in',piv_in,'px',piv_px)
for n in (1,2,3):
    src=f'{S}/l12a/av/plan-{n}-clean{"6" if n==1 else "5"}.jpg'
    g=cv2.imread(src,cv2.IMREAD_GRAYSCALE)
    M=cv2.getRotationMatrix2D(piv_px,deg,1.0)
    o=cv2.warpAffine(g,M,(g.shape[1],g.shape[0]),flags=cv2.INTER_CUBIC,borderValue=255)
    # check the matrix does what turn() does
    q=M@np.array([100.0,200.0,1.0]); assert np.allclose(q,turn(100,200,piv_px),atol=1e-6),(q,turn(100,200,piv_px))
    out=f'{S}/l12a/lvl/plan-{n}-level6.jpg'
    cv2.imwrite(out,cv2.cvtColor(o,cv2.COLOR_GRAY2BGR),[cv2.IMWRITE_JPEG_QUALITY,95])
    if not apply: continue
    r=plot('sheet','plan','Avon',f'B0{n}','--file',out); print(n,json.dumps(r.get('result',r))[:400])
devs=plot('device','list','Avon')['result']
if apply:
    print(plot('sheet','display','Avon','B01,B02,B03','--tone','color','--opacity','55','--contrast','45').get('ok'))
    for d in devs:
        if d.get('sheet') not in ('B01','B02','B03'): continue
        x,y=turn(d['at'][0],d['at'][1],piv_in)
        r=plot('device','move','Avon',d['device'],'--to',f'{x:.3f},{y:.3f}')
        if not r.get('ok'): print('FAIL',d['device'],r)
    print('moved')
