# Page points on a Sheet's PDF plan -> Viewport inches, from `plot sheet list` (run from the repo root).
# usage: python3 -I pt.py <job> <sheet> x,y [x,y ...]   prints "X,Y" per point, space separated
import json, subprocess, sys
job, sheet, pts = sys.argv[1], sys.argv[2], sys.argv[3:]
r = subprocess.run(['node', 'bin/plot.mjs', 'sheet', 'list', job], capture_output=True, text=True)
p = next(s for s in json.loads(r.stdout)['result'] if s['sheet'] == sheet)['plan']
b, k = p['box'], p['pointIn']
out = []
for xy in pts:
    x, y = map(float, xy.split(','))
    out.append(f"{b['x'] + x * k:.3f},{b['y'] + y * k:.3f}")
print(' '.join(out))
