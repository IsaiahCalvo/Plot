# Closets, closet spots, controllers and doors for Mt Holly from closets.json, acp-rows.json, doors-rows.json (spots.py).
# usage: PLOT_JOBS_ROOT=... python3 -I build-job.py <work dir>   (run from the repo root)
# Doors go in EDC's order per school (garage Rdr-1..3 first at Folwell), so Plot's tags follow EDC's Rdr numbers.
import json, subprocess, sys
W = sys.argv[1]; J = 'Mt Holly Schools'
def plot(*a):
    r = subprocess.run(['node', 'bin/plot.mjs', *a], capture_output=True, text=True)
    out = json.loads(r.stdout or '{}')
    res = out.get('result', {}) if isinstance(out.get('result'), dict) else {}
    print(' '.join(a[:3]), out.get('ok'), out.get('error') or res.get('changes', {}).get('added') or '', res.get('warning') or res.get('note') or '')
    if not out.get('ok'): sys.exit(1)
    return out
for c in json.load(open(f'{W}/closets.json')):
    # Existing Trove closets on the owner's network: no new wall, no backbone (calc: no Cat6 runs for controllers).
    plot('closet', 'add', J, '--floor', '1', '--name', c['name'], '--building', c['building'], '--wall', 'existing', '--backbone', 'none')
    plot('closet', 'spot', J, f"{c['name']}, {c['building']}", '--sheet', c['sheet'], '--at', c['at'])
plot('device', 'add', J, '--from', f'{W}/acp-rows.json')
plot('device', 'add', J, '--from', f'{W}/doors-rows.json')
