"""UI audit 38: before/after pairs for docs/ui/audit-ui/round-38/.

Usage: python3 scripts/audit-ui-38-pairs.py <shots dir> <out dir>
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


pair("a-history-pair", "before-a-history-1366.png", "after-a-history-1366.png", (0, 0, 310, 260), 2)
pair("b-search-none-390-pair", "before-b-libraries-none-390.png", "after-b-libraries-none-390.png")
pair("b-blocks-none-390-pair", "before-b-blocks-none-390.png", "after-b-blocks-none-390.png")
pair("b-categories-1366-pair", "before-b-libraries-desk-1366.png", "after-b-libraries-desk-1366.png", (44, 0, 567, 420))
pair("c-issue-groups-1366-pair", "before-messy-c-issue-1366.png", "after-messy-c-issue-1366.png", (483, 0, 883, 768))
pair("c-issue-foot-1366-pair", "before-messy-c-issue-1366.png", "after-messy-c-issue-1366.png", (483, 640, 883, 768), 2, True)
