# B03 roof aerial: EDC's donor labels (EXT-1..8, E/W pairs, RA/IDF risers) typed at their spots, plus a plan note.
# Plot has no Device for a donor (it is a part of the head-end Typical), so the words are Text (gap 169).
# usage: PLOT_JOBS_ROOT=... python3 roof.py <sheet-list.json>   (run from the repo root)
import json, subprocess, sys
J = 'Black Horse Pike Timber Creek'
plan = {s['sheet']: s for s in json.load(open(sys.argv[1]))['result']}['B03']['plan']
b, k = plan['box'], plan['pointIn']
def vp(x, y):   # aerial.png on page 7: box 1278, 886.73, 910.12 x 681.32 pt, 891 x 667 px
    px, py = (x - 1278) / 910.12 * 891, (y - 886.73) / 681.32 * 667
    return '%.3f,%.3f' % (b['x'] + px * k, b['y'] + py * k)
WORDS = [('EXT-1', 1785.2, 1304.8), ('EXT-2', 1858.6, 1346.8), ('EXT-3', 1592.2, 1139.8), ('EXT-4', 1659.7, 1179.5),
         ('EXT-5', 1810.2, 1133.7), ('EXT-6', 1908.1, 1153.7), ('EXT-7', 1894.6, 1207.3), ('EXT-8', 1966.6, 1251.5),
         ('E  W', 1817, 1324.8), ('E  W', 1926.5, 1227.4), ('E  W', 1842, 1153.8), ('E  W', 1624, 1159.9),
         ('RA / IDF', 1824.3, 1384.4), ('RA / IDF', 1925.2, 1291.4), ('RA', 1689, 1133.7), ('IDF', 1632.9, 1213.4)]
def plot(*a):
    r = subprocess.run(['node', 'bin/plot.mjs', *a], capture_output=True, text=True)
    o = json.loads(r.stdout or '{}'); print(a[1], a[-1][:40], o.get('ok'), o.get('error'))
for w, x, y in WORDS:
    plot('shape', 'text', J, 'B03', '--center', vp(x, y), '--text', w, '--size', '7pt', '--bold', '--color', 'c00000', '--background', 'white')
plot('sheet', 'notes', J, 'B03', '--add', 'Donor antennas EXT-1 to EXT-8: two per head end on one pole and non-penetrating roof mount, '
     'one aimed West (Bands 25/4 and 5) and one East (Band 12/13), per EDC\'s optimization result. See Types M1 and M2.')
