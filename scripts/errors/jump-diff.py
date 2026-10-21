# For scripts/errors/jump-film.mjs: how a filmed change arrived. Prints the
# changed share of the screen, the frames that carried it, and the biggest
# share of the change one frame carried ("abrupt" at 85% or more).
import sys, glob
import numpy as np
from PIL import Image
d = sys.argv[1]
paths = sorted(glob.glob(f"{d}/[0-9][0-9][0-9].png"))
load = lambda p: np.asarray(Image.open(p).convert("L").resize((720, 450)), dtype=np.int16)
if len(paths) < 2:
    print("no frames"); sys.exit()
fs = [load(p) for p in paths]
a, z = fs[0], fs[-1]
total = np.abs(z - a) > 12
area = total.mean() * 100
if total.sum() < 200:
    print(f"area {area:5.1f}%  (no change)"); sys.exit()
steps = []
for i in range(1, len(fs)):
    moved = (np.abs(fs[i] - fs[i - 1]) > 12) & total
    steps.append(moved.sum() / total.sum())
moving = sum(1 for s in steps if s > 0.03)
big = max(steps)
at = steps.index(big) + 1
ys, xs = np.nonzero(total)
tag = "ABRUPT" if big >= 0.85 and area > 0.6 else ""
print(f"area {area:5.1f}%  frames {moving:2d}  one-frame {big*100:4.0f}% (#{at:03d})  box x{xs.min()*2}-{xs.max()*2} y{ys.min()*2}-{ys.max()*2} {tag}")
