# MDF, controllers, cameras, doors and hubs for one option of Hoboken Jackson St, from spots.py's rows.
# usage: PLOT_JOBS_ROOT=... python3 -I build-job.py <work dir> <job> A|B   (run from the repo root)
import json, subprocess, sys
W, J, OPT = sys.argv[1], sys.argv[2], sys.argv[3]

def plot(*a):
    r = subprocess.run(['node', 'bin/plot.mjs', *a], capture_output=True, text=True)
    out = json.loads(r.stdout or '{}')
    res = out.get('result', {}) if isinstance(out.get('result'), dict) else {}
    print(' '.join(a[:3]), out.get('ok'), out.get('error') or res.get('changes', {}).get('added') or '', res.get('warning') or '')
    if not out.get('ok'): sys.exit(1)
    return out

sheets = json.load(open(f'{W}/sheets.json'))['result']
p = next(s for s in sheets if s['sheet'] == 'B01')['plan']; b, k = p['box'], p['pointIn']
at = lambda x, y: f"{b['x'] + x * k:.3f},{b['y'] + y * k:.3f}"
# MDF 132 on A1.11 (the District IT's "X MDF" on the camera markup). The District furnishes the network: the
# camera calc buys no switch, the AC calc's "Cat6 runs for controllers" end on the District's switch.
plot('closet', 'add', J, '--floor', '1', '--name', 'MDF', '--room', '132')
plot('closet', 'spot', J, 'MDF', '--sheet', 'B01', '--at', at(1951, 790))
plot('closet', 'wall', J, 'MDF', '--network', 'others', '--rack', 'none')
# One AC equipment closet (calc): 2 AC42 for the 8 wired doors, 2 AC12 for the wireless hubs.
acps = [dict(block='ACP', sheet='B01', at=at(1935 + (i % 2) * 22, 815 + (i // 2) * 22), model=m, location='MDF 132', closet='MDF')
        for i, m in enumerate(['AC42', 'AC42', 'AC12', 'AC12'])]
json.dump(acps, open(f'{W}/acp-rows.json', 'w'))
plot('device', 'add', J, '--from', f'{W}/acp-rows.json')
cams = json.load(open(f'{W}/cams.json'))
heads = [c.pop('_heading') for c in cams]
json.dump(cams, open(f'{W}/cam-rows.json', 'w'))
added = plot('device', 'add', J, '--from', f'{W}/cam-rows.json')['result']['changes']['added']
tags = [a.split(' ', 1)[1] for a in added if a.startswith('Device ')]
for tag, h in zip(tags, heads):
    plot('device', 'view', J, tag, '--heading', str(h))
plot('device', 'add', J, '--from', f'{W}/rows-{OPT}.json')
plot('device', 'add', J, '--from', f'{W}/hubs-{OPT}.json')
# Lobby #2's door and camera home down Stair #1 (ST02 on A1.12, ST01 under it on A1.11). On Level 1 the run goes from
# the stair (1400,1720) to MDF 132 (1951,790) along the corridors: 551 + 930 pt = 165 ft at 1/8" (9 pt a foot). Plot
# measures it on the stacked Level 1 plan: 167 ft.
p2 = next(s for s in sheets if s['sheet'] == 'B02')['plan']; b2, k2 = p2['box'], p2['pointIn']
at2 = lambda x, y: f"{b2['x'] + x * k2:.3f},{b2['y'] + y * k2:.3f}"
run = plot('pathway', 'add', J, '--sheet', 'B02', '--kind', 'homeRun', '--to', 'MDF',
           '--points', ' '.join(at2(*p) for p in [(1330, 1800), (1400, 1800), (1400, 1745)]))
pid = (run['result'].get('pathway') or {}).get('id') or 'B02/1'
plot('pathway', 'edit', J, pid, '--devices', 'CR-2-01,C-2-01')   # the Level 1 leg Plot measures on B01 (gap 4, FIXED)
