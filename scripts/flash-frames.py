# Find flashes in the frames scripts/lib/flash-probe.mjs saved: a frame that
# differs from both neighbours (by more than a few pixels' worth) while the
# neighbours match each other. Also reports the biggest single-frame change.
#   python3 scripts/flash-frames.py <probe out dir>
import json, os, sys
import numpy as np
from PIL import Image

def load(p):
    return np.asarray(Image.open(p).convert("L"), dtype=np.int16)

def diff(a, b):
    if a.shape != b.shape: return 1.0
    return float((np.abs(a - b) > 24).mean())

root = sys.argv[1]
for step in sorted(os.listdir(root)):
    d = os.path.join(root, step)
    if not os.path.isdir(d): continue
    names = sorted(n for n in os.listdir(d) if n.endswith(".png"))
    imgs = [load(os.path.join(d, n)) for n in names]
    flashes = []
    worst = (0.0, None)
    for i in range(1, len(imgs)):
        dd = diff(imgs[i - 1], imgs[i])
        if dd > worst[0]: worst = (dd, names[i])
    for i in range(1, len(imgs) - 1):
        a, b, c = diff(imgs[i - 1], imgs[i]), diff(imgs[i], imgs[i + 1]), diff(imgs[i - 1], imgs[i + 1])
        if a > 0.0015 and b > 0.0015 and c < min(a, b) * 0.35:
            flashes.append((names[i], round(a, 4), round(b, 4), round(c, 4)))
    print(json.dumps({"step": step, "frames": len(imgs), "flashes": flashes[:8], "worst": [round(worst[0], 4), worst[1]]}))
