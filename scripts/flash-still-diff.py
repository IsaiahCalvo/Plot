# For scripts/flash-film-sweep.mjs: a flash is a painted frame that differs from
# the screen where the screen ends as it began. start.png and end.png are the
# settled screens before and after the press; f###.png are the frames between.
#   python3 scripts/flash-still-diff.py <dir>
# Prints "FLASH <px> box ... frame ..." when 150 px or more of the still part
# changed in a frame, else "still".
import sys, glob, os
import numpy as np
from PIL import Image
d = sys.argv[1]
load = lambda p: np.asarray(Image.open(p).convert("RGB").resize((1440, 900)), dtype=np.int16)
a, z = load(f"{d}/start.png"), load(f"{d}/end.png")
still = np.abs(a - z).max(axis=2) <= 8
# Grow the changed part by 6 px: soft edges and shadows of what the press shows belong to it.
changed = ~still
share = changed.mean() * 100
grown = changed.copy()
for dy in range(-6, 7, 3):
    for dx in range(-6, 7, 3):
        grown |= np.roll(np.roll(changed, dy, axis=0), dx, axis=1)
still = ~grown
# The Saved / Saving chip in the top right blinks on every edit, as it should.
still[0:40, 1300:1440] = False
worst, at, box = 0, "", ""
for p in sorted(glob.glob(f"{d}/f[0-9][0-9][0-9].png")):
    f = load(p)
    t = (np.abs(f - a).max(axis=2) > 28) & (np.abs(f - z).max(axis=2) > 28) & still
    c = int(t.sum())
    if c > worst:
        ys, xs = np.nonzero(t)
        worst, at, box = c, os.path.basename(p), f"x{xs.min()}-{xs.max()} y{ys.min()}-{ys.max()}"
# A pane that slides moves the desk under it: most of the screen changes, and what it passes over is not a flash.
kind = "MOVE" if share > 12 else "FLASH"
print(f"{kind} {worst}px box {box} frame {at} (press changed {share:.0f}% of the screen)" if worst >= 150 else f"still ({worst}px)")
