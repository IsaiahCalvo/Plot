# Read the frames scripts/flash-film.mjs wrote and name each flash: a frame that
# differs from both the start (000.png) and the settled end (999.png).
#   python3 scripts/flash-film-diff.py <out dir>/<scene>
import sys, glob, os
import numpy as np
from PIL import Image
d = sys.argv[1]
load = lambda p: np.asarray(Image.open(p).convert("RGB").resize((1440, 900)), dtype=np.int16)
a, z = load(f"{d}/000.png"), load(f"{d}/999.png")
worst = 0
for p in sorted(glob.glob(f"{d}/[0-9][0-9][0-9].png")):
    n = os.path.basename(p)
    if n in ("000.png", "999.png"):
        continue
    f = load(p)
    da = np.abs(f - a).max(axis=2) > 24
    dz = np.abs(f - z).max(axis=2) > 24
    t = da & dz
    c = int(t.sum())
    if c > 40:
        ys, xs = np.nonzero(t)
        print(f"{n} transient {c}px box x{xs.min()}-{xs.max()} y{ys.min()}-{ys.max()}")
        worst = max(worst, c)
print(os.path.basename(d), "worst transient", worst)
