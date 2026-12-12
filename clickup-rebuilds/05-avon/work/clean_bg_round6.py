# Avon round 6 (look pass 12): plan-1-clean5.jpg -> plan-1-clean6.jpg. Same pixel size. No wall or word added.
# The fire plan's grid line cut "002" (Fac.) in two and left a smear under "001A" (BA/Dir. of Curr.).
# plan-1-rgb.jpg (the scan) shows both names whole apart from the grid line itself.
# usage: clean_bg_round6.py <plan-1-clean5.jpg> <plan-1-clean6.jpg>
import sys, numpy as np, cv2
src, out = sys.argv[1], sys.argv[2]
o = cv2.imread(src, cv2.IMREAD_GRAYSCALE)
# 1. "002": the grid line's gap (rows 462..466) is closed only in a column that has letter ink right above and right below it.
n = 0
for x in range(1670, 1776):
    if o[461, x] < 110 and o[467, x] < 110:
        o[462:467, x] = 0; n += 1
# 2. the two grid line dashes left beside "002" (stray marks on blank floor): tight white boxes.
o[461:467, 1642:1669] = 255
o[461:467, 1777:1800] = 255
# 3. under "001A": the smear the grid line left below the letters (the scan's letters end at row 457, the grid line ran at 462..464).
o[458:466, 2262:2373] = 255
cv2.imwrite(out, cv2.cvtColor(o, cv2.COLOR_GRAY2BGR), [cv2.IMWRITE_JPEG_QUALITY, 95])
print(o.shape, n, 'columns closed in 002')
