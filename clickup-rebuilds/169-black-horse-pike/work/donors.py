# B03 roof aerial: EDC's donor antennas EXT-1..8 as each head end's donor parts placed on the plan (`plot device part`,
# KAL-698, gap 8), and each closet's riser spot at EDC's "RA / IDF" arrow (where the donor coax drops to the closet).
# Replaces roof.py, which typed the EXT, E W and RA / IDF words as Text.
# usage: PLOT_JOBS_ROOT=... python3 donors.py <sheet-list.json> <out donors.json>   (run from the repo root)
# Spots are page 7 points read off the PDF's vector marks (each antenna icon's center; each riser arrow's tip).
# Pairs: EDC does not say which pair serves which head end; each pair sits over its head end's wing on the aerial
# (EXT-1/2 the B wing, WP-1; EXT-3/4 by F Corridor, WP-2; EXT-5/6 the E Corridor middle, WP-3 at the MDF; EXT-7/8
# the D wing, WP-4). Aim: each wedge points to the middle of its pair, E (left, odd) and W (right, even), as EDC's
# "E W" words sit beside them; Bands 25/4 and 5 West, 12/13 East per the optimization result.
import json, subprocess, sys
J = 'Black Horse Pike Timber Creek'
plan = {s['sheet']: s for s in json.load(open(sys.argv[1]))['result']}['B03']['plan']
b, k = plan['box'], plan['pointIn']
def vp(x, y):   # aerial.png on page 7: box 1278, 886.73, 910.12 x 681.32 pt, 891 x 667 px
    px, py = (x - 1278) / 910.12 * 891, (y - 886.73) / 681.32 * 667
    return '%.3f,%.3f' % (b['x'] + px * k, b['y'] + py * k)
PAIRS = [('WP-1-01', 'M1', 1776.8, 1857.3, 1324.3, 'EXT-1', 'EXT-2'), ('WP-1-02', 'M2', 1583.9, 1664.3, 1159.3, 'EXT-3', 'EXT-4'),
         ('WP-1-03', 'M1', 1801.9, 1882.3, 1153.3, 'EXT-5', 'EXT-6'), ('WP-1-04', 'M1', 1886.3, 1966.7, 1226.8, 'EXT-7', 'EXT-8')]
rows = []
for head, _, xe, xw, y, te, tw in PAIRS:
    rows += [dict(device=head, part='DON', sheet='B03', at=vp(xe, y), tag=te, aim='E'),
             dict(device=head, part='DON2', sheet='B03', at=vp(xw, y), tag=tw, aim='W')]
json.dump(rows, open(sys.argv[2], 'w'), indent=1)
# Riser spots at the arrow tips. The MDF pair (EXT-5/6) has no arrow: its riser is taken under the mast, as the other
# three arrows point (a guess, approximate).
RISERS = [('IDF B Corridor', 1822.8, 1331.0, 60), ('IDF C Corridor', 1630.7, 1160.0, 45), ('MDF', 1842.1, 1153.3, -45),
          ('IDF D Corridor', 1923.7, 1237.5, 50)]   # the last: page points to stand the words below (+) or above (-)
def plot(*a):
    r = subprocess.run(['node', 'bin/plot.mjs', *a], capture_output=True, text=True)
    o = json.loads(r.stdout or '{}'); print(' '.join(a[:4]), o.get('ok'), o.get('error'))
for name, x, y, dy in RISERS:   # the words off the pair, with a leader, so they cover no donor mark
    plot('closet', 'spot', J, name, '--sheet', 'B03', '--at', vp(x, y), '--label', vp(x, y + dy), '--width', '3.2', '--riser')
# EDC's "RA" (roof access hatch) beside the C Corridor pair: a word on the aerial, not a part or a closet.
plot('shape', 'text', J, 'B03', '--center', vp(1688.8, 1133.3), '--text', 'RA', '--size', '7pt', '--bold', '--color', 'c00000', '--background', 'white')
