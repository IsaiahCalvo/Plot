# Look pass 23: white out the room tags that cannot be read on the level 1 scan
# (name lines, number box, SQ FT line). Boxes are tight to each tag; walls, doors,
# EXIT marks, capacity tags and TD notes are left alone.  Made by us, not on the source.
# usage: python3 untag_look23.py b02-before-look23.png b02.png
import sys
from PIL import Image, ImageDraw
R = [
 (713,462,817,534),            # CORRIDOR (Exit B) - name typed over
 (918,478,1052,567),(408,543,542,634),(1026,828,1129,898),(1058,953,1172,1023),
 (318,1008,416,1030),(318,1030,421,1066),           # closet by door swing
 (523,1223,657,1320),(1103,1178,1234,1270),(1020,1570,1124,1624),(1220,1553,1322,1621),
 (1260,1678,1367,1750),(510,1718,602,1736),(510,1736,612,1770),
 (1318,1848,1420,1942),(722,1888,858,1977),(1396,2148,1502,2244),
 (705,2443,806,2462),(705,2462,810,2494),(618,2576,740,2672),
 (900,2540,1002,2606),(900,2606,992,2618),(1151,2856,1252,2907),
 (1945,2370,2052,2441),        # VESTIBULE - name typed over
 (2136,2466,2268,2486),(2152,2486,2253,2517),   # WAITING AREA - typed
 (2398,2264,2498,2354),        # ADMIN OFFICE - typed
 (2333,2496,2431,2565),        # COAT CLOSET - typed (leader kept)
 (1742,2576,1845,2627),        # LOBBY - typed
 (2698,2378,2802,2447),(2663,2603,2767,2672),
 (1702,2724,1849,2749),(1726,2749,1824,2780),
 (1942,2714,2043,2767),
 (2103,2684,2180,2704),(2105,2704,2189,2722),(2100,2722,2199,2754),
 (2116,2826,2172,2846),(2116,2846,2190,2864),(2100,2864,2199,2897),
 (1965,2923,2067,3013),(2112,2974,2180,3010),(2104,2994,2194,3008),
 (1392,2729,1510,2747),(1399,2747,1499,2780),   # tag in the west toilet room
 (2249,2869,2299,2971),(1012,1688,1050,1708),
 (2388,2853,2532,2947),(2668,2888,2774,2980),(1743,2983,1851,3007),
]
im = Image.open(sys.argv[1]); d = ImageDraw.Draw(im)
white = 255 if im.mode == 'L' else (255,255,255)
import numpy as np
for x0,y0,x1,y1 in R: d.rectangle((x0,y0,x1-1,y1-1), fill=white)
# faint halo left by the sharpening round each tag: near-white only, lines untouched
a = np.array(im)
for x0,y0,x1,y1 in R:
    s = a[y0-20:y1+20, x0-20:x1+20]; s[s > 232] = 255
im = Image.fromarray(a); d = ImageDraw.Draw(im)
# room outline put back where a tag's number box sat on it (staff toilet rooms)
for x,y0,y1 in [(2100,2722,2755),(2198,2722,2737),(2198,2864,2877)]:
    d.line((x,y0,x,y1), fill=90, width=2)
im.save(sys.argv[2]); print(im.size, im.mode, len(R))
