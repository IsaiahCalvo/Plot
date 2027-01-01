# Retyped room names as Text on a plan Sheet: one "paste" step (act editVerb) of lifted-style Text shapes
# (face bold, the stroke's colour, turned), so they can match the scan's grey and its tilt.
# usage: addnames.py <jobs root> <job> <sheetId> <names.json>   names: [{text, x, y (baseline start, Viewport inches), pt, rot, color}]
import sys, json, subprocess, os, uuid
S='/tmp/claude-0/-home-user-plot/08031956-55ca-59d3-987a-30d741c4eb76/scratchpad'
root, job, sid, f = sys.argv[1:5]
PADX, PADY = 5/96, 4/96
shapes=[]
for n in json.load(open(f)):
    s=n['pt']/72; base=PADY+(1.25*s-s)/2+s*0.8
    w=round(len(n['text'])*s*0.62+2*PADX,3); h=round(1.25*s+2*PADY,3)
    geom={'kind':'text','origin':{'xIn':round(n['x']-PADX,3),'yIn':round(n['y']-base,3)},'widthIn':w,'heightIn':h,'text':n['text'],'background':'none','sizePt':n['pt'],'face':n.get('face','bold')}
    if n.get('rot'): geom['rotDeg']=n['rot']
    if n.get('family'): geom['family']=n['family']
    if n.get('italic'): geom['italic']=True
    shapes.append({'id':str(uuid.uuid4()),'layerId':'layer-shapes','stroke':{'color':n.get('color','#737373'),'weightIn':0.015,'dash':[]},'geom':geom})
act={'type':'editVerb','sheetId':sid,'edit':{'verb':'paste','clip':{'shapes':shapes,'devices':[]},'dxIn':0,'dyIn':0}}
r=subprocess.run(['node','bin/plot.mjs','act',job,'--action',json.dumps(act)],cwd=S+'/w33',env=dict(os.environ,PLOT_JOBS_ROOT=root),capture_output=True,text=True)
print(r.stdout[:600], r.stderr[:300])
