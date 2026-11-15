# Avon round 7 (look pass 13): plan-1-level6.jpg -> plan-1-level7.jpg. Same pixel size. White only; no wall or word drawn.
# 1. The thin dashed leftover of the fire plan's grid line across Fac. 002 to 001B: only loose specks (ink joined to
#    nothing else, 200 px or less) that lie within 6 px of the line, and only on open floor (x 1594..1792 and 1990..2100).
#    Pieces that touch a wall or a letter are joined to it and stay.
# 2. The name "BA/Dir. of Curr. 001A" (smeared D, grid line through the 1): its own letters whitened (each letter's ink
#    grown 4 px), so the name can be retyped as a Text box on the Sheet. No wall is inside the grown ink.
# usage: clean_bg_round7.py <plan-1-level6.jpg> <plan-1-level7.jpg>
import sys, numpy as np, cv2
src, out = sys.argv[1], sys.argv[2]
g = cv2.imread(src, cv2.IMREAD_GRAYSCALE)
o = g.copy()
k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9))
# 1
n, lab, st, _ = cv2.connectedComponentsWithStats((g < 200).astype(np.uint8), 8)
took = []
for i in range(1, n):
    x, y, w, h, a = st[i]
    if a > 200 or not ((1594 <= x and x + w <= 1792) or (1990 <= x and x + w <= 2100)): continue
    ys, xs = np.where(lab[y:y+h, x:x+w] == i); ys += y; xs += x
    if np.abs(ys - (508 - 0.0837 * (xs - 1600))).max() > 6: continue
    m = cv2.dilate((lab == i).astype(np.uint8), k)
    o[m > 0] = 255; took.append((int(x), int(y), int(x + w), int(y + h), int(a)))
# 2
n, lab, st, _ = cv2.connectedComponentsWithStats((g < 170).astype(np.uint8), 8)
letters = 0
for i in range(1, n):
    x, y, w, h, a = st[i]
    if 2205 <= x and x + w <= 2355 and 325 <= y and y + h <= 450:
        o[cv2.dilate((lab == i).astype(np.uint8), k) > 0] = 255; letters += 1
# the last r of "Curr." touches the cabinet line east of it, so it is joined to the wall: its own box, ending 1 px short of that line.
o[376:401, 2327:2346] = 255
cv2.imwrite(out, cv2.cvtColor(o, cv2.COLOR_GRAY2BGR), [cv2.IMWRITE_JPEG_QUALITY, 95])
print(o.shape, 'grid specks', took, 'name pieces', letters)
