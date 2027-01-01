# Specialty Steel round 5: plant-plan-clean2.jpg -> plant-plan-clean5.jpg (same 2225 x 2601).
# The owner's print is an evacuation map. Hidden here, each cut tight to the mark: the route arrows, the stars and
# the numbered exit boxes. Kept: every wall, room name, machine block and machine number. Nothing is drawn.
# A mark is taken off as its own ink only (pixels darker than the ground around them, inside a narrow band on the mark)
# and the ground colour around it is put there: white on the floor, the block's grey where an arrow crosses a machine.
# Long straight horizontal or vertical lines (walls, partitions) under a star or a box are protected.
import sys, numpy as np, cv2
src, out = sys.argv[1], sys.argv[2]
dbg = sys.argv[3] if len(sys.argv) > 3 else None
g = cv2.imread(src, cv2.IMREAD_GRAYSCALE); H, Wd = g.shape
S = Wd / 1711.0                                  # coordinates below were read off a 1711 px wide view
P = lambda x, y: (int(round(x * S)), int(round(y * S)))
med = cv2.medianBlur(g, 61)
ink = (g.astype(np.int16) < med.astype(np.int16) - 45).astype(np.uint8)
dark = (g < 110).astype(np.uint8)
wall = cv2.morphologyEx(dark, cv2.MORPH_OPEN, np.ones((1, 141), np.uint8)) | cv2.morphologyEx(dark, cv2.MORPH_OPEN, np.ones((141, 1), np.uint8))
wall = cv2.dilate(wall, np.ones((3, 3), np.uint8))
ARROWS = [  # polyline, head at the last point
 [(388, 322), (222, 155), (180, 1012)],
 [(705, 847), (548, 384)],
 [(962, 885), (720, 885)],
 [(1530, 1490), (1338, 645)],
 [(1338, 660), (1256, 866), (1030, 886)],
 [(1285, 770), (1314, 695), (1340, 645)],
 [(178, 1160), (362, 1525), (622, 1640)],
 [(625, 1605), (632, 1298)],
 [(655, 1365), (1168, 1906)],
 [(1265, 1906), (1487, 1612)],
]
KEEP = [(814, 1515, 850, 1565),      # the partition the long south-east arrow crosses: both its edges stay whole
        (395, 366, 640, 383),        # bottom edge of the Fast Response Board box under an arrow head
        (364, 318, 396, 345)]        # top of the partition by 102
BOXES = [(558, 192, 624, 272), (972, 840, 1034, 925), (1304, 545, 1374, 632), (142, 1040, 212, 1128),
         (613, 1175, 680, 1277), (616, 1668, 686, 1766), (1501, 1514, 1572, 1619), (1180, 1841, 1249, 1939)]   # exit boxes 8, 7, 6, 1, 3, 2, 5, 4
STARS = [(420, 105), (1078, 157), (348, 232), (383, 236), (52, 455), (40, 885), (38, 1357), (1267, 372), (1633, 450),
         (850, 1010), (580, 1035), (610, 1155), (652, 1810), (173, 1918), (1548, 1662), (1483, 1915)]
band = np.zeros((H, Wd), np.uint8)
for a in ARROWS:
    pts = np.array([P(*p) for p in a], np.int32)
    cv2.polylines(band, [pts], False, 1, int(22 * S / 1.3))
    cv2.circle(band, tuple(pts[-1]), int(30 * S / 1.3), 1, -1)
    v = pts[-1] - pts[-2]; v = v / np.linalg.norm(v)
    cv2.circle(band, tuple((pts[-1] - v * 18 * S / 1.3).astype(int)), int(30 * S / 1.3), 1, -1)   # the head lies behind the tip
keep = np.zeros((H, Wd), np.uint8)
for i, (x0, y0, x1, y1) in enumerate(KEEP):
    a0, a1 = P(x0, y0), P(x1, y1)
    keep[a0[1]:a1[1], a0[0]:a1[0]] = wall[a0[1]:a1[1], a0[0]:a1[0]] if i < 1 else 1   # first one: only the long straight lines stay
erase = band & cv2.dilate(ink, np.ones((3, 3), np.uint8)) & (1 - keep)
# machine blocks stay whole: a black block is not touched, a grey block loses only the black arrow line across it
k = np.ones((35, 35), np.uint8)
darksolid = cv2.dilate(cv2.morphologyEx((g < 90).astype(np.uint8), cv2.MORPH_OPEN, k), np.ones((9, 9), np.uint8))
greysolid = cv2.morphologyEx((g < 215).astype(np.uint8), cv2.MORPH_OPEN, k)
erase &= (1 - darksolid); erase &= 1 - (greysolid & (g >= 100).astype(np.uint8))
m2 = np.zeros((H, Wd), np.uint8)
for x0, y0, x1, y1 in BOXES:
    a0, a1 = P(x0, y0), P(x1, y1); m2[a0[1]:a1[1], a0[0]:a1[0]] = 1
for x, y in STARS:
    c = P(x, y); r = int(26 * S / 1.3); m2[c[1] - r:c[1] + r, c[0] - r:c[0] + r] = 1
erase |= m2 & cv2.dilate(ink, np.ones((5, 5), np.uint8)) & (1 - wall)
# ground colour: the median of what is around, not counting ink
gg = g.copy(); gg[cv2.dilate(ink, np.ones((7, 7), np.uint8)) > 0] = 0
num = cv2.blur((gg > 0).astype(np.float32), (41, 41)); sm = cv2.blur(gg.astype(np.float32), (41, 41))
ground = np.where(num > 0.05, sm / np.maximum(num, 1e-3), 255).astype(np.uint8)
ground[ground > 225] = 255
o = g.copy(); o[erase > 0] = ground[erase > 0]
cv2.imwrite(out, o, [cv2.IMWRITE_JPEG_QUALITY, 93])
if dbg:
    v = cv2.cvtColor(g, cv2.COLOR_GRAY2BGR); v[band > 0] = (v[band > 0] * 0.6 + np.array([0, 0, 255]) * 0.4).astype(np.uint8); v[m2 > 0] = (v[m2 > 0] * 0.6 + np.array([255, 0, 0]) * 0.4).astype(np.uint8)
    cv2.imwrite(dbg, v)
print('erased px', int(erase.sum()), o.shape)
