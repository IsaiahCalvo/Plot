# Closets, riser spots and Devices for Black Horse Pike from closets.json / devices.json (spots.py).
# usage: PLOT_JOBS_ROOT=... python3 build-job.py <work dir> [devices]   (run from the repo root; "devices" skips the closets)
# Devices take Plot's own tags (WP-1-01, ANT-1-01, PAN-1-01 ...) in EDC's order, with EDC's label as --oldTag and in the
# description (job 106's way). EDC's typed labels (DM-ANT-13 and PAN-ANT-13) made the cable label rule IN-yy-zz print
# IN-ANT-13 twice and read "ANT" as the floor (gap 169-2), so the first pass with typed tags was taken back.
import json, subprocess, sys
W = sys.argv[1]; J = 'Black Horse Pike Timber Creek'
def plot(*a):
    r = subprocess.run(['node', 'bin/plot.mjs', *a], capture_output=True, text=True)
    out = json.loads(r.stdout or '{}')
    print(' '.join(a[:3]), out.get('ok'), out.get('error') or out.get('result', {}).get('changes') or out.get('result', {}).get('warning'))
    return out
if 'devices' not in sys.argv[2:]:
    for c in json.load(open(f'{W}/closets.json')):
        plot('closet', 'add', J, '--floor', '1', '--name', c['name'], '--backbone', 'none')
        plot('closet', 'spot', J, c['name'], '--sheet', 'B01', '--at', '%s,%s' % tuple(c['at']))
        if c['riser']:
            plot('closet', 'spot', J, c['name'], '--sheet', 'B02', '--at', '%s,%s' % tuple(c['riser']), '--riser')
devs = json.load(open(f'{W}/devices.json'))
rows = [dict(block=d['block'], sheet=d['sheet'], at='%s,%s' % tuple(d['at']), oldTag=d['tag'], typical=d['typical'],
             closet=d['closet'], description=f"{d['description']} (EDC {d['tag']})") for d in devs]
json.dump(rows, open(f'{W}/device-rows.json', 'w'), indent=1)
plot('device', 'add', J, '--from', f'{W}/device-rows.json')
