"""UI audit 40: before/after pairs for docs/ui/audit-ui/round-40/.

Usage: python3 scripts/audit-ui-40-pairs.py <shots dir> <out dir>
Before on the left (or top), after on the right (or under), a red bar between.
"""
import sys
from PIL import Image

src, out = sys.argv[1], sys.argv[2]
RED = (220, 38, 38)


def pair(name, before, after, box=None, scale=1, stack=False):
    a = Image.open(f"{src}/{before}").convert("RGB")
    b = Image.open(f"{src}/{after}").convert("RGB")
    if box:
        a, b = a.crop(box), b.crop(box)
    if scale != 1:
        a = a.resize((a.width * scale, a.height * scale), Image.LANCZOS)
        b = b.resize((b.width * scale, b.height * scale), Image.LANCZOS)
    bar = 6
    if stack:
        im = Image.new("RGB", (max(a.width, b.width), a.height + bar + b.height), RED)
        im.paste(a, (0, 0))
        im.paste(b, (0, a.height + bar))
    else:
        im = Image.new("RGB", (a.width + bar + b.width, max(a.height, b.height)), RED)
        im.paste(a, (0, 0))
        im.paste(b, (a.width + bar, 0))
    im.save(f"{out}/{name}.png", optimize=True)


pair("a-draft-card-1366-pair", "before-a-draft-while-1366.png", "after-a-draft-while-1366.png", (1104, 0, 1366, 420))
pair("a-draft-menu-1366-pair", "before-a-menu-while-1366.png", "after-a-menu-while-1366.png", (285, 360, 545, 470), 2, True)
pair("b-taken-code-1366-pair", "before-b-taken-code-1366.png", "after-b-taken-code-1366.png", (44, 0, 308, 768))
pair("b-added-1366-pair", "before-b-added-1366.png", "after-b-added-1366.png", (44, 0, 308, 768))
pair("b-delete-used-1366-pair", "before-b-delete-used-1366.png", "after-b-delete-used-1366.png", (44, 360, 308, 560), 2)
