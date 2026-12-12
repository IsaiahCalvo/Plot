"""Keep only the lines a reader can see (extract-vendor.py).

EMF art is shaded: gradients come as bands and wedges, highlights as soft shapes. Their
edges are real geometry but show as nothing on the maker's picture. So each candidate
line is checked against Inkscape's own render of the same EMF: a piece of line stays
where the picture changes tone across it (an edge) or where the line itself is darker
or lighter than both sides (a drawn stroke).
"""
import math
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image

STEP = 1.5  # px between samples along a line
OFF = 2.5  # px: how far to each side of the line to look
TONE = 5  # 0..255 grey levels: smallest change that shows on black
REL = 0.08  # plus this share of the lighter side: on light grey a change must be bigger
SHARE = 0.5  # a line is kept whole when this share of it shows
LONG = 60  # samples: longer lines may also keep just the runs that show


def render(svg: Path, box, out: Path, px_w: int):
    """Inkscape's render of svg's area `box` (user units) at px_w pixels wide: [..., 0] the grey
    tone on white paper, [..., 1] the coverage (0 where nothing is drawn), both 0..255."""
    if not out.exists():
        out.parent.mkdir(parents=True, exist_ok=True)  # Inkscape does not make the folder; a fresh cache has none
        a0, b0, a1, b1 = box
        subprocess.run(["inkscape", str(svg), f"--export-area={a0}:{b0}:{a1}:{b1}", f"--export-width={px_w}",
                        "--export-background-opacity=0", "--export-type=png",
                        "-o", str(out)], check=True, capture_output=True)
    rgba = np.asarray(Image.open(out).convert("RGBA"), dtype=np.float32)
    a = rgba[..., 3:4] / 255
    grey = (rgba[..., :3] * a + 255 * (1 - a)).mean(axis=2)
    return np.stack([grey, rgba[..., 3]], axis=2)


def _sample(img, x, y):
    h, w = img.shape
    xi = np.clip(np.round(x).astype(int), 0, w - 1)
    yi = np.clip(np.round(y).astype(int), 0, h - 1)
    return img[yi, xi]


def seen(lines, img, box, rel=REL):
    """The visible runs of each polyline (units of box), as polylines."""
    a0, b0, a1, b1 = box
    h, w = img.shape[:2]
    tone, cover = img[..., 0], img[..., 1]
    sx, sy = w / ((a1 - a0) or 1), h / ((b1 - b0) or 1)
    out = []
    for ln in lines:
        pts = [((p[0] - a0) * sx, (p[1] - b0) * sy) for p in ln]
        dense, src = [], []
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            n = max(1, int(math.hypot(x1 - x0, y1 - y0) / STEP))
            for i in range(n):
                t = i / n
                dense.append((x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, x1 - x0, y1 - y0))
        dense.append((*pts[-1], *(dense[-1][2:] if dense else (1, 0))))
        d = np.array(dense)
        L = np.hypot(d[:, 2], d[:, 3]) + 1e-9
        nx, ny = -d[:, 3] / L, d[:, 2] / L
        c = _sample(tone, d[:, 0], d[:, 1])
        s1 = _sample(tone, d[:, 0] + nx * OFF, d[:, 1] + ny * OFF)
        s2 = _sample(tone, d[:, 0] - nx * OFF, d[:, 1] - ny * OFF)
        t = TONE + rel * np.maximum(np.maximum(s1, s2), c)
        ok = (np.abs(s1 - s2) > t) | (np.abs(c - (s1 + s2) / 2) > t)
        # the silhouette always shows, even a white case on white paper
        k1 = _sample(cover, d[:, 0] + nx * OFF, d[:, 1] + ny * OFF)
        k2 = _sample(cover, d[:, 0] - nx * OFF, d[:, 1] - ny * OFF)
        edge = (np.minimum(k1, k2) < 20) & (np.maximum(k1, k2) > 200)
        strong = _close(edge | (np.abs(s1 - s2) > 2.5 * t), 3)
        ok = _close(ok | edge, 3)
        if ok.mean() >= SHARE:  # a line shows or not as a whole: no broken facets
            out.append(list(ln))
            continue
        if len(ok) < LONG:
            continue
        run = []  # a long outline that shows clearly only in part (it runs into a same-tone neighbour)
        for flag, (x, y) in zip(strong, d[:, :2]):
            if flag:
                run.append((x / sx + a0, y / sy + b0))
            elif run:
                if len(run) > LONG // 3:
                    out.append(run)
                run = []
        if len(run) > LONG // 3:
            out.append(run)
    return out


def _close(ok, gap):
    """Bridge short gaps in a visible run (a line crossing a glint) and drop lone flickers."""
    ok = ok.copy()
    idx = np.flatnonzero(ok)
    for a, b in zip(idx, idx[1:]):
        if 1 < b - a <= gap + 1:
            ok[a:b] = True
    return ok
