#!/usr/bin/env python3
"""Self-check for pdf_stencil.py --drop-dims, with no test framework:

    python3 .claude/skills/plot-new-system/scripts/test_pdf_stencil.py

Draws a made-up maker's dimension drawing with PyMuPDF (a box with a hole and a thin seam,
plus dimension and extension lines, arrowheads, a leader, a diameter sign drawn as shapes,
a dash-dot centerline and a center mark), lifts it, and checks that only the box, the hole
and the seam are left, at the published size. Prints "ok" and exits 0, or names what failed.
"""
import json
import subprocess
import sys
import tempfile
from pathlib import Path

try:
    import pymupdf
except ImportError:
    try:
        import fitz as pymupdf  # type: ignore
    except ImportError:
        print("skip: needs PyMuPDF (pip install pymupdf)")
        sys.exit(0)

HERE = Path(__file__).resolve().parent
THIN, HEAVY = 0.3, 1.0


def arrow(page, tip, toward):
    """A filled arrowhead with its tip at tip, pointing away from toward."""
    dx, dy = tip[0] - toward[0], tip[1] - toward[1]
    n = (dx * dx + dy * dy) ** 0.5
    ux, uy = dx / n, dy / n
    base = (tip[0] - 6 * ux, tip[1] - 6 * uy)
    pts = [tip, (base[0] - 2 * uy, base[1] + 2 * ux), (base[0] + 2 * uy, base[1] - 2 * ux)]
    sh = page.new_shape()
    sh.draw_polyline(pts)
    sh.finish(color=None, fill=(0, 0, 0), closePath=True)
    sh.commit()


def line(page, pts, width=THIN, dashes=None):
    sh = page.new_shape()
    sh.draw_polyline(pts)
    sh.finish(color=(0, 0, 0), width=width, dashes=dashes, closePath=False)
    sh.commit()


def drawing(path):
    doc = pymupdf.open()
    page = doc.new_page(width=400, height=320)
    sh = page.new_shape()  # the product: a 200 x 150 pt box (8 x 6 in) with a hole
    sh.draw_rect(pymupdf.Rect(100, 100, 300, 250))
    sh.draw_circle((150, 175), 15)
    sh.finish(color=(0, 0, 0), width=HEAVY)
    sh.commit()
    line(page, [(100, 230), (300, 230)])  # a thin seam on the product: it must stay
    # width: extension lines past the box, a dimension line broken for its number, arrowheads
    line(page, [(100, 96), (100, 60)])
    line(page, [(300, 96), (300, 60)])
    line(page, [(100, 70), (180, 70)])
    line(page, [(220, 70), (300, 70)])
    arrow(page, (100, 70), (180, 70))
    arrow(page, (300, 70), (220, 70))
    page.insert_text((186, 73), '8.00"', fontsize=8)
    # height: the same on the right, the number beside the line
    line(page, [(304, 100), (345, 100)])
    line(page, [(304, 250), (345, 250)])
    line(page, [(335, 100), (335, 250)])
    arrow(page, (335, 100), (335, 250))
    arrow(page, (335, 250), (335, 100))
    page.insert_text((338, 178), '6.00"', fontsize=8)
    # a leader from a diameter callout to the hole, the diameter sign drawn as shapes
    page.insert_text((42, 140), '1.25"', fontsize=8)
    sh = page.new_shape()
    sh.draw_circle((36, 137), 3)
    sh.draw_line((32, 141), (40, 133))
    sh.finish(color=(0, 0, 0), width=HEAVY)
    sh.commit()
    line(page, [(66, 142), (90, 142), (139, 165)])
    arrow(page, (139, 165), (90, 142))
    # centerlines: dash-dot across the hole, and a solid thin center mark
    line(page, [(125, 175), (175, 175)], dashes="[6 2 1 2] 0")
    line(page, [(150, 152), (150, 198)])
    doc.save(str(path))


def lift(pdf, out, *extra):
    cmd = [sys.executable, str(HERE / "pdf_stencil.py"), "--pdf", str(pdf), "--page", "1",
           "--maker", "testmaker", "--maker-name", "Test", "--license", "test", "--source", "file:test",
           "--look", "box", "--model", "BOX-1", "--name", "Box", "--kind", "other", "--out-dir", str(out),
           "--drop-dims", "--drop-text-shapes", *extra]
    return subprocess.run(cmd, capture_output=True, text=True)


def main():
    fails = []

    def check(what, ok):
        print(("pass: " if ok else "FAIL: ") + what)
        if not ok:
            fails.append(what)

    with tempfile.TemporaryDirectory() as tmp:
        pdf, out = Path(tmp) / "drawing.pdf", Path(tmp) / "art"
        drawing(pdf)
        for clip in ("20,40,370,280", "20,70,370,280"):  # the second cuts through the width's dimension line
            r = lift(pdf, out, "--clip", clip, "--view", "front", "--width-in", "8", "--height-in", "6")
            check(f"clip {clip}: runs", r.returncode == 0)
            if r.returncode:
                print(r.stderr)
                continue
            res = json.loads(r.stdout[r.stdout.index("{"):])
            check(f"clip {clip}: size is the box, 8 x 6 in (got {res['size_in']})", res["size_in"] == [8.0, 6.0])
            check(f"clip {clip}: only the box, the hole and the seam are left (got {res['shapes_kept']} shapes)",
                  res["shapes_kept"] == 3)
            view = json.loads((out / "testmaker.json").read_text())["stencils"][0]["views"]["front"]
            moves = [s for p in view["prims"] for s in p["segs"] if s[0] == "M"]
            check(f"clip {clip}: the seam is kept at 8 in long", any(abs(s[2] - 130 / 150 * 6) < 0.01 for s in moves))
        r = lift(pdf, out, "--clip", "20,40,370,280", "--view", "side", "--height-in", "6")
        src = json.loads((out / "testmaker.json").read_text())["stencils"][0]["source"]
        check("each view keeps its own source note", set(src.get("views", {})) == {"front", "side"})
        r = lift(pdf, out, "--clip", "20,40,370,280", "--view", "front", "--width-in", "1.3", "--height-in", "10.4")
        check("a width and height that do not fit the view fail with a plain reason",
              r.returncode != 0 and "Pass only the size this view shows" in r.stderr)
    print("ok" if not fails else f"{len(fails)} failed")
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
