"""UI audit 39: before/after pairs for docs/ui/audit-ui/round-39/.

Usage: python3 scripts/audit-ui-39-pairs.py <shots dir> <out dir>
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


pair("a-drawer-issue-390-pair", "before-a-drawer-issue-390.png", "after-a-drawer-issue-390.png")
pair("a-drawer-new-390-pair", "before-a-drawer-new-390.png", "after-a-drawer-new-390.png")
pair("b-range-one-1366-pair", "before-b-range-one-1366.png", "after-b-range-one-1366.png", (483, 640, 883, 752), 2, True)
pair("b-range-past-1366-pair", "before-b-range-past-1366.png", "after-b-range-past-1366.png", (483, 640, 883, 752), 2, True)
pair("b-range-empty-390-pair", "before-b-range-empty-390.png", "after-b-range-empty-390.png", (16, 750, 374, 828), 2, True)
