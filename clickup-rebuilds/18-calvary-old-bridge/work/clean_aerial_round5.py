# Calvary B01 round 5. In: the aerial picture out of plans/site-aerial-turned-clean.pdf. Out: same size picture.
# Inside the white floor plan: the green evacuation band goes to white (walls, door swings and room names on it stay),
# the red FACP icon and the two red riser dots are hidden with tight white boxes (their leaders cross walls and stay).
# Outside it: the four red fire-plan signs (key box, gas, sprinkler/water, electrical) are covered with a box of the
# ground colour around them, then the whole aerial is washed half way to white so the plan reads first and the
# "PROOF"/"CRG" watermark sinks. Nothing is drawn.
import sys, numpy as np, cv2
src, out = sys.argv[1], sys.argv[2]
WASH = float(sys.argv[3]) if len(sys.argv) > 3 else 0.5
a = cv2.imread(src); H, Wd = a.shape[:2]
b, g, r = [a[..., i].astype(np.int16) for i in range(3)]
E = lambda k: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))
green = ((g > r + 35) & (g > b + 35) & (g > 110)).astype(np.uint8)
white = (np.minimum(np.minimum(b, g), r) >= 235).astype(np.uint8)
m = cv2.morphologyEx(white | green, cv2.MORPH_OPEN, E(5))
m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, E(11))
n, l, st, _ = cv2.connectedComponentsWithStats(m)
plan = (l == 1 + int(np.argmax(st[1:, 4]))).astype(np.uint8)
n, l, st, _ = cv2.connectedComponentsWithStats(1 - plan)
for i in range(1, n):
    if st[i, 4] < 30000: plan[l == i] = 1
plan = cv2.morphologyEx(plan, cv2.MORPH_OPEN, E(31))          # the green tail and star outside the walls are not floor
n, l, st, _ = cv2.connectedComponentsWithStats(plan)
plan = (l == 1 + int(np.argmax(st[1:, 4]))).astype(np.uint8)
core = cv2.morphologyEx(plan, cv2.MORPH_OPEN, E(101))         # the green star and exit tail stick out past the walls
plan = cv2.dilate(plan & cv2.dilate(core, E(41)), E(7))
o = a.copy()
blue = ((b > g + 30) & (b > r + 30)).astype(np.uint8)
lum = a.min(2)
# green band and grey watermark leftovers inside the plan go to white; black walls and blue names stay
green2 = ((g > r + 20) & (g > b + 20)).astype(np.uint8)
gk = cv2.dilate(green2, E(5)) & plan & (a.max(2) > 100).astype(np.uint8) & (1 - blue)
o[gk > 0] = 255
grey = plan & (lum > 165).astype(np.uint8) & (1 - cv2.dilate(blue, E(3)))
o[grey > 0] = 255
# red marks: the solid part of each (the sign or icon, not its thin leader)
red = ((r > 170) & (g < 110) & (b < 110)).astype(np.uint8)
solid = cv2.dilate(cv2.morphologyEx(cv2.morphologyEx(red, cv2.MORPH_CLOSE, E(25)), cv2.MORPH_OPEN, E(21)), E(5))
n, l, st, _ = cv2.connectedComponentsWithStats(solid)
hole = np.zeros((H, Wd), np.uint8)
for i in range(1, n):
    x, y, w, h, ar = st[i]
    if plan[y:y + h, x:x + w].mean() > 0.7:
        o[y:y + h, x:x + w] = 255; print('white box', x, y, w, h)
    else:
        hole[max(0, y - 3):y + h + 3, max(0, x - 3):x + w + 3] = 1; print('ground box', x, y, w, h)
hole[835:935, 172:318] = 1                                     # the gas sign's white pipe picture beside its red half
hole &= (1 - plan)
o = cv2.inpaint(o, hole, 7, cv2.INPAINT_TELEA)                # ground colour from around each sign
outside = plan == 0
o[outside] = (255 - (255 - o[outside].astype(np.float32)) * WASH).astype(np.uint8)
cv2.imwrite(out, o); cv2.imwrite(out.replace('.png', '-mask.png'), plan * 255)
