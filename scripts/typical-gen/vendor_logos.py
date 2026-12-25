"""Drop makers' logos and wordmarks from vendor art before it becomes line work (extract-vendor.py).

Isaiah's stencil rule: no logos, no dimension lines, no stray marks. vendor_text.py drops
rows of lettering from the finished line work, but a wordmark whose letters merge into one
blob, a badge box left behind once its letters go, or a mark of identical bars (Fortinet's)
gets through. So each maker's logo is also found where it is drawn, in the EMF picture (or
Visio page), before the visible-line pass.

A logo is known by its glyphs: each path's kind (fill or stroke) and command letters, hashed
(vendor-sources/<maker>.json "logos"). That is scale-free, so the same logo matches at any
size, and holds no geometry: the repo keeps hashes, never art. Where enough distinct glyphs
of one logo sit in a row, that row is the logo; everything drawn inside its box (letters,
their holes, the badge behind them) is removed, so the panel under it draws as if the logo
was never there. A logo can also name exact fill colours ("fills": the Fortinet bars are
upright bars, told apart only by their colour: "bars" keeps only shapes 4 times taller than wide). Looks no rule reaches use per-look
"dropIn" boxes (view inches).
"""
import hashlib

MIN_LETTERS = 8  # a glyph needs this many signature characters to count (plain boxes do not)


def item_sig(it):
    """One painted item as text: f/s (fill, stroke) plus its command letters."""
    return it["kind"][0] + "".join(s[0] for s in it.get("segs", []))


def sig_hash(sig):
    return hashlib.sha1(sig.encode()).hexdigest()[:10]


def _bbox(segs):
    """Box of what a path draws (a bare moveto, such as the stray M 0,0 some EMF letters start with, draws nothing)."""
    segs = [s for i, s in enumerate(segs) if s[0] != "M" or (i + 1 < len(segs) and segs[i + 1][0] not in "MZ")]
    xs = [v for s in segs for v in s[1::2]]
    ys = [v for s in segs for v in s[2::2]]
    return (min(xs), min(ys), max(xs), max(ys)) if xs else None


def _rows(seeds):
    """Group seed boxes [(i, box, key)] into rows: overlapping in height, gaps under 1.5 heights."""
    rows = []
    for s in sorted(seeds, key=lambda s: s[1][0]):
        b = s[1]
        for r in rows:
            x0, y0, x1, y1 = r["box"]
            h = max(y1 - y0, b[3] - b[1], 1e-9)
            ov = min(y1, b[3]) - max(y0, b[1])
            ratio = (b[3] - b[1]) / max(y1 - y0, 1e-9)
            if ov >= 0.5 * min(y1 - y0, b[3] - b[1]) and b[0] - x1 <= 1.5 * h and 0.5 <= ratio <= 2.0:
                r["box"] = (min(x0, b[0]), min(y0, b[1]), max(x1, b[2]), max(y1, b[3]))
                r["keys"].add(s[2])
                break
        else:
            rows.append({"box": b, "keys": {s[2]}})
    return rows


def logo_boxes(items, logos):
    """[(box, name, pad)]: where a known logo is drawn among items (their own units)."""
    boxes = []
    sigs = [item_sig(it) if it.get("segs") else "" for it in items]
    bbs = [_bbox(it.get("segs", [])) for it in items]
    for lg in logos or []:
        glyphs, fills = set(lg.get("glyphs", [])), {f.lower() for f in lg.get("fills", [])}
        seeds = []
        for i, (sg, b) in enumerate(zip(sigs, bbs)):
            if not b:
                continue
            if sg[:1] == "f" and len(sg) >= MIN_LETTERS and sig_hash(sg) in glyphs:
                seeds.append((i, b, sig_hash(sg)))
            elif fills and it_fill(items[i]) in fills and (not lg.get("bars") or b[3] - b[1] >= 4 * (b[2] - b[0])):
                seeds.append((i, b, "fill:" + str(round(b[0], 3))))
        need, (lo, hi) = lg.get("min", 4), lg.get("aspect", (2.0, 14.0))
        for flip in (False, True) if not lg.get("bars") else (False,):  # wordmarks also run up a side
            f = (lambda b: (b[1], b[0], b[3], b[2])) if flip else (lambda b: b)
            for r in _rows([(i, f(b), k) for i, b, k in seeds]):
                x0, y0, x1, y1 = r["box"]
                if len(r["keys"]) >= need and lo <= (x1 - x0) / max(y1 - y0, 1e-9) <= hi:
                    box = _chain(r["box"], [b and f(b) for b in bbs], lg["chain"]) if lg.get("chain") else r["box"]
                    boxes.append((f(box), lg.get("name", ""), lg.get("pad", 0.3)))
    return boxes


def _chain(box, bbs, gap):
    """Grow a logo's row along the letters next to it that no glyph hash names (a wordmark
    drawn in a variant the config has not seen): anything of about the row's height, in the
    row, within gap x its height. Taller things (ports, panels) stop it."""
    x0, y0, x1, y1 = box
    h, oy0, oy1 = y1 - y0, y0, y1
    grew = True
    while grew:
        grew = False
        for b in bbs:
            if not b or (b[0] >= x0 and b[2] <= x1 and b[1] >= y0 - 0.3 * h and b[3] <= y1 + 0.3 * h):
                continue
            bh = b[3] - b[1]
            ov = min(y1, b[3]) - max(y0, b[1])
            near = max(b[0] - x1, x0 - b[2]) <= gap * h
            band = b[1] >= oy0 - 0.6 * h and b[3] <= oy1 + 0.6 * h
            if 0.2 * h <= bh and band and ov >= 0.6 * bh and near and b[2] - b[0] <= 3 * h:
                x0, x1 = min(x0, b[0]), max(x1, b[2])
                y0, y1 = min(y0, b[1]), max(y1, b[3])
                grew = True
    return x0, y0, x1, y1


def it_fill(it):
    return (it.get("fill") or "").lower() if it["kind"] == "fill" else ""


def drop_logos(items, logos, found=None, gone=None):
    """items without anything drawn inside a known logo's box (grown by its "pad" x its height).
    found (a list) collects the names of the logos removed; gone (a list) their boxes."""
    boxes = logo_boxes(items, logos)
    if not boxes:
        return items
    grown = []
    for (x0, y0, x1, y1), name, pad in boxes:
        m = pad * min(y1 - y0, x1 - x0)
        grown.append((x0 - m, y0 - m, x1 + m, y1 + m))
        if found is not None:
            found.append(name)
    keep = []
    for it in items:
        b = _bbox(it.get("segs", [])) if it.get("segs") else None
        if b and any(b[0] >= g[0] and b[1] >= g[1] and b[2] <= g[2] and b[3] <= g[3] for g in grown):
            if gone is not None:
                gone.append(b)
            continue
        keep.append(it)
    return keep


def glyph_set(items, start, end):
    """The "glyphs" config entry for a logo drawn as items[start:end] (used when adding a logo)."""
    return sorted({sig_hash(item_sig(it)) for it in items[start:end]
                   if it["kind"] == "fill" and it.get("segs") and len(item_sig(it)) >= MIN_LETTERS})
