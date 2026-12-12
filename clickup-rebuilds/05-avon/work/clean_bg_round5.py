# Avon round 5: plan-N-clean.jpg -> plan-N-clean5.jpg. Same pixel size. Nothing drawn.
# Corridor tint and paper noise to white, ink to black (stair fills keep their grey so the white S- names still read);
# pen marks and ghost labels hidden with white boxes cut tight to the mark, never over a wall or a room name.
import sys, numpy as np, cv2
which, src, out = sys.argv[1], sys.argv[2], sys.argv[3]
g = cv2.imread(src, cv2.IMREAD_GRAYSCALE)
lut = np.clip((np.arange(256) - 55) * 255.0 / (168 - 55), 0, 255).astype(np.uint8)
o = lut[g]
med = cv2.medianBlur(g, 7)
o[(med >= 172) & (g > 140)] = 255            # corridor tint: flat light grey goes to paper, lines in it stay
BOXES = {   # x0, y0, x1, y1 in picture pixels
 '1': [(2226, 1698, 2314, 1749),   # "No Lock" (pen)
       (2249, 1749, 2319, 1813)],  # circled 3 (pen); its right and lower rim lie on the walls and stay
 '2': [(1986, 170, 2052, 236),    # circled mark at the north exit (pen)
       (1998, 236, 2050, 292),    # "No" (pen)
       (2006, 290, 2052, 312)],   # "Lo" of "Lock" (pen); "ck" lies on the door frame and stays
 '3': [(1656, 576, 1880, 683),    # "Attic Access" label box (its letters do not survive the scan)
       (2026, 1109, 2300, 1216), (2300, 1124, 2308, 1206),   # "Attic Access to Roof Access" label box
       (424, 1374, 494, 1446),    # circled S (pen) in 208
       (1026, 1426, 1086, 1494),  # circled S (pen) by the 208 door; its right rim lies on the wall and stays
       (1468, 1612, 1502, 1662), (1466, 1546, 1488, 1558), (1772, 1562, 1794, 1602),
       (1830, 1558, 1984, 1616)],  # "ACCESS WINDOW" label box under the roof wall (smeared by the scan)   # ghost marks in the open roof area
}[which]
import json, os
extra = os.environ.get('BOXES')
if extra: BOXES = BOXES + [tuple(b) for b in json.loads(extra)]
for x0, y0, x1, y1 in BOXES: o[y0:y1, x0:x1] = 255
cv2.imwrite(out, cv2.cvtColor(o, cv2.COLOR_GRAY2BGR), [cv2.IMWRITE_JPEG_QUALITY, 92])
print(which, o.shape, len(BOXES), 'boxes')
