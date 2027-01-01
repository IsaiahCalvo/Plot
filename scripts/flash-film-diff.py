# Read the frames scripts/flash-film.mjs wrote and name each flash: a frame that
# differs from both the start (000.png) and the settled end (999.png).
#   python3 scripts/flash-film-diff.py <out dir>/<scene> [x0,y0,x1,y1 ...]
# Boxes after the folder are left out: a fade the step means to show (a menu opening, the
# Saving... chip in the corner), so only what should have stayed still is counted.
import sys, glob, os
import numpy as np
from PIL import Image
d = sys.argv[1]
load = lambda p: np.asarray(Image.open(p).convert("RGB").resize((1440, 900)), dtype=np.int16)
a, z = load(f"{d}/000.png"), load(f"{d}/999.png")
keep = np.ones(a.shape[:2], dtype=bool)
for box in sys.argv[2:]:
    x0, y0, x1, y1 = (int(float(v)) for v in box.split(","))
    keep[max(0, y0):max(0, y1), max(0, x0):max(0, x1)] = False
worst = 0
for p in sorted(glob.glob(f"{d}/[0-9][0-9][0-9].png")):
    n = os.path.basename(p)
    if n in ("000.png", "999.png"):
        continue
    f = load(p)
    da = np.abs(f - a).max(axis=2) > 24
    dz = np.abs(f - z).max(axis=2) > 24
    t = da & dz & keep
    c = int(t.sum())
    if c > 40:
        ys, xs = np.nonzero(t)
        print(f"{n} transient {c}px box x{xs.min()}-{xs.max()} y{ys.min()}-{ys.max()}")
        worst = max(worst, c)
print(os.path.basename(d), "worst transient", worst)
