#!/usr/bin/env python3
"""Lift one product view's vector line work from a maker's PDF into a vendor-art bundle.

    python3 pdf_stencil.py --pdf drawing.pdf --page 2 --clip 30,450,120,560 \\
        --maker schlage --maker-name "Schlage" --license "Maker's drawing; EDC drawings only" \\
        --source https://.../data-sheet.pdf --look ad-400-cy --model AD-400-CY --name "AD-400 lock" \\
        --kind lock-cylindrical --view front --height-in 9.46 --drop-dims --drop-text-shapes

--clip is in PDF points, top left origin (find it with pdf_pages.py --render, then
--render with --clip to check). The clip's vector paths are cut to it, scaled so the
drawing (or --size-box) matches the published --width-in / --height-in, and written
in inches, y down, origin at the drawing's top left. Text is never lifted. The
bundle is <out-dir>/<maker>.json (format plot-vendor-art/1, default out dir
$PLOT_VENDOR_ART, else the Plot repo's vendor-art/ folder, where the makers' art is
kept for EDC's own drawings); any other folder inside a repo is refused. A preview (maker's page beside the line work, same scale) is
written as <maker>--<look>--<view>.svg/.png next to the bundle, or at --preview.

Run it once per view with the same --look to build up a stencil's views; the other
views and published sizes are kept. A side/left/right view's width is stored as the
published depth (d), as is a top view's height.
"""
import signal
if hasattr(signal, "SIGPIPE"):  # piped to head: stop quietly (Windows has no SIGPIPE)
    signal.signal(signal.SIGPIPE, signal.SIG_DFL)
import argparse
import html
import json
import os
import re
import subprocess
import sys
from pathlib import Path

sys.dont_write_bytecode = True  # keep the skill folder clean
sys.path.insert(0, str(Path(__file__).resolve().parent))
from pdf_stencil_clean import drop_specks, drop_text_shapes, seg_count, to_prims  # noqa: E402
from pdf_stencil_dims import dim_words, drop_dims  # noqa: E402
from pdf_stencil_geom import bbox, lift  # noqa: E402
from pdf_stencil_preview import preview_svg, write_preview  # noqa: E402

try:
    import pymupdf
except ImportError:  # older PyMuPDF
    try:
        import fitz as pymupdf  # type: ignore
    except ImportError:
        sys.exit("Needs PyMuPDF: pip install pymupdf")

FORMAT = "plot-vendor-art/1"
REPO = Path(__file__).resolve().parents[4]


def args():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a = ap.add_argument
    a("--pdf", required=True)
    a("--page", type=int, required=True, help="page number, from 1")
    a("--clip", required=True, help="x0,y0,x1,y1 in PDF points around one view")
    a("--maker", required=True, help="folder id, lowercase-dashes (schlage, hes, bosch)")
    a("--maker-name", required=True)
    a("--license", required=True, help="the maker's terms, in short")
    a("--source", required=True, help="URL of the PDF")
    a("--look", required=True, help="stencil id after <maker>/ (ad-400-cy)")
    a("--model", action="append", required=True, help="model number; repeat or comma list")
    a("--name", required=True)
    a("--kind", required=True, help="camera-dome, reader, strike, lock-cylindrical, ...")
    a("--view", required=True, help="front, side, top, back, ...")
    a("--width-in", type=float, help="published width of the drawing (or --size-box)")
    a("--height-in", type=float, help="published height of the drawing (or --size-box)")
    a("--depth-in", type=float, help="published depth, stored only")
    a("--size-box", help="x0,y0,x1,y1 points: the part the published size covers (default: all line work)")
    a("--min-seg", type=float, default=0.03, help="inches at full size: drop shapes smaller than this")
    a("--drop-dims", action="store_true", help="drop dimension marks: dimension, extension and leader lines, "
      "arrowheads, centerlines, and small glyphs (a diameter sign) beside dimension numbers")
    a("--drop-text-shapes", action="store_true", help="drop rows of small closed shapes (lettering drawn as paths)")
    a("--text-max-h", type=float, default=0.25, help="inches at full size: taller shapes are never lettering")
    a("--note", default="", help="source note, e.g. 'Exterior view, page 2'")
    a("--out-dir", default=os.environ.get("PLOT_VENDOR_ART") or str(REPO / "vendor-art"))
    a("--preview", help="preview .svg path (a .png is written beside it)")
    return ap.parse_args()


def rect(s, what):
    try:
        v = [float(x) for x in s.split(",")]
    except ValueError:
        v = []
    if len(v) != 4 or v[2] <= v[0] or v[3] <= v[1]:
        sys.exit(f"{what} needs x0,y0,x1,y1 with x1 > x0 and y1 > y0")
    return pymupdf.Rect(*v)


def inside_git(p: Path):
    """The git work tree p is in (or the Plot repo), else None."""
    p = p.resolve()
    if p == REPO or REPO in p.parents:
        return REPO
    for d in [p, *p.parents]:
        if (d / ".git").exists():
            return d
    try:
        top = subprocess.run(["git", "-C", str(p if p.exists() else p.parent), "rev-parse", "--show-toplevel"],
                             capture_output=True, text=True, timeout=10)
        return Path(top.stdout.strip()) if top.returncode == 0 and top.stdout.strip() else None
    except (OSError, subprocess.SubprocessError):
        return None


def scale(a, box, quiet=False):
    """Inches per point, from the published size and the drawing's box (points)."""
    bw, bh = box[2] - box[0], box[3] - box[1]
    ks = []
    if a.width_in:
        ks.append(a.width_in / bw)
    if a.height_in:
        ks.append(a.height_in / bh)
    if not ks:
        if not quiet:
            print("warning: no --width-in or --height-in; taking the PDF at full size (1 pt = 1/72 in)", file=sys.stderr)
        return 1 / 72
    off = abs(ks[0] - ks[1]) / max(ks) if len(ks) == 2 else 0
    if off > 0.03 and not quiet:
        sys.exit(f"The published width and height do not fit the drawn view: its shape is off by {off:.1%} "
                 f"(drawn {bw:.1f} x {bh:.1f} pt). Pass only the size this view shows (--width-in for its "
                 f"width or --height-in for its height), or set --size-box around the part that size covers. "
                 f"Check the clip with pdf_pages.py --render --clip too: a dimension line left in it changes the shape.")
    return sum(ks) / len(ks)


def merge(out: Path, a, stencil):
    """Write the stencil into <out>/<maker>.json, replacing one with the same id (its other views kept)."""
    path = out / f"{a.maker}.json"
    if path.exists():
        bundle = json.loads(path.read_text())
        if bundle.get("format") != FORMAT or bundle.get("maker") != a.maker:
            sys.exit(f"{path} is not a {FORMAT} bundle for {a.maker}")
    else:
        bundle = {"format": FORMAT, "maker": a.maker, "stencils": []}
    bundle.update({"makerName": a.maker_name, "license": a.license, "source": bundle.get("source") or a.source})
    old = next((s for s in bundle["stencils"] if s["id"] == stencil["id"]), None)
    if old:
        stencil["views"] = {**old.get("views", {}), **stencil["views"]}
        # Each view keeps its own source (page, clip, note); the look's note lists them all.
        olds = old.get("source", {})
        views = olds.get("views") or {v: {k: olds[k] for k in ("url", "page", "note") if k in olds}
                                      for v in old.get("views", {}) if v != a.view}  # a bundle from before per-view notes
        views = {**views, **stencil["source"]["views"]}
        stencil["source"]["views"] = views
        stencil["source"]["note"] = "; ".join(f"{v}: {s.get('note', '')}" for v, s in views.items()) if len(views) > 1 else views[a.view]["note"]
        stencil["published"] = {**old.get("published", {}), **stencil["published"]}
        olds = {m["model"]: m for m in old.get("models", [])}
        for m in stencil["models"]:
            m["published"] = {**olds.get(m["model"], {}).get("published", {}), **m["published"]}
        bundle["stencils"] = [stencil if s["id"] == stencil["id"] else s for s in bundle["stencils"]]
    else:
        bundle["stencils"].append(stencil)
    bundle = {k: bundle[k] for k in ("format", "maker", "makerName", "license", "source", "stencils")}
    path.write_text(json.dumps(bundle, separators=(",", ":")) + "\n")
    return path, bool(old)


def main():
    a = args()
    if not re.fullmatch(r"[a-z0-9-]+", a.maker) or not re.fullmatch(r"[a-z0-9][a-z0-9._-]*", a.look):
        sys.exit("--maker and --look must be lowercase letters, digits and dashes")
    models = [m.strip() for v in a.model for m in v.split(",") if m.strip()]
    if not models or any("/" in m for m in models):
        sys.exit("--model needs at least one model number, with no '/'")
    out = Path(a.out_dir).expanduser()
    repo = inside_git(out)
    if repo and out.resolve() != (REPO / "vendor-art").resolve():
        sys.exit(f"Refusing to write maker art into a repo ({repo}) outside Plot's vendor-art/ folder. "
                 "Use that folder, or one outside every repo.")
    out.mkdir(parents=True, exist_ok=True)

    doc = pymupdf.open(a.pdf)
    if not 1 <= a.page <= doc.page_count:
        sys.exit(f"Page {a.page} is not in this PDF (it has {doc.page_count})")
    page = doc[a.page - 1]
    clip = rect(a.clip, "--clip")
    pieces = lift(page, clip)
    if not pieces:
        sys.exit("No vector line work in that clip. Is the drawing a picture? Try pdf_pages.py --render with --clip.")
    maxw = max((pc["w"] for pc in pieces if pc["w"] is not None), default=0)
    n0 = len(pieces)
    if a.drop_dims:
        pieces = drop_dims(pieces, clip, maxw, dim_words(page, clip))
    if not pieces:
        sys.exit("Every shape was dropped; leave off --drop-dims")
    k = scale(a, bbox_of(a.size_box) if a.size_box else bbox(pieces), quiet=True)
    pieces = drop_specks(pieces, a.min_seg / k)
    rows = []
    if a.drop_text_shapes:
        pieces, rows = drop_text_shapes(pieces, k, a.text_max_h)
        if a.drop_dims and rows:  # lines and brackets that end at lettering drawn as shapes
            pieces = drop_dims(pieces, clip, maxw, rows, glyphs="outside")
    if not pieces:
        sys.exit("Every shape was dropped; loosen --min-seg or leave off the drop options")
    box = bbox(pieces)
    k = scale(a, bbox_of(a.size_box) if a.size_box else box)
    tx = lambda p: ((p[0] - box[0]) * k, (p[1] - box[1]) * k)  # noqa: E731
    prims = to_prims(pieces, tx, maxw)
    size = [round((box[2] - box[0]) * k, 3), round((box[3] - box[1]) * k, 3)]
    view = {"size": size, "prims": prims}

    # a side view's width is the product's depth; a top view's height is its depth
    wk = "d" if a.view in ("side", "left", "right", "profile") else "w"
    hk = "d" if a.view in ("top", "bottom", "plan") else "h"
    published = {key: v for key, v in ((wk, a.width_in), (hk, a.height_in), ("d", a.depth_in)) if v}
    sid = f"{a.maker}/{a.look}"
    note = a.note or f"{a.view} view lifted from the maker's PDF, page {a.page}, clip {a.clip} pt"
    stencil = {
        "id": sid, "maker": a.maker, "model": " / ".join(models), "name": a.name, "kind": a.kind,
        "method": "vector",
        "source": {"url": a.source, "page": a.page, "note": note,
                   "views": {a.view: {"url": a.source, "page": a.page, "clip": a.clip, "note": note}}},
        "published": published, "views": {a.view: view},
        "models": [{"model": m, "name": a.name, "published": published} for m in models],
    }
    path, replaced = merge(out, a, stencil)

    pv = Path(a.preview) if a.preview else out / f"{a.maker}--{a.look}--{a.view}.svg"
    title = html.escape(f"{sid} {a.view}")
    png = write_preview(preview_svg(page, clip, (box[0], box[1]), k, view, title), pv)
    sub = box_in(bbox_of(a.size_box), box, k) if a.size_box else None
    print(json.dumps({
        "bundle": str(path), "stencil": sid, "view": a.view, "replaced": replaced,
        "size_in": size, "size_box_in": sub, "published": published,
        "shapes_in_clip": n0, "shapes_kept": len(pieces), "text_rows_dropped": len(rows),
        "segments": seg_count(prims), "weights": [p["w"] for p in prims],
        "preview_svg": str(pv), "preview_png": str(png) if png else None,
    }, indent=1))


def bbox_of(s):
    r = rect(s, "--size-box")
    return (r.x0, r.y0, r.x1, r.y1)


def box_in(sub, box, k):
    """The size box in view inches: [x, y, w, h]."""
    return [round((sub[0] - box[0]) * k, 3), round((sub[1] - box[1]) * k, 3),
            round((sub[2] - sub[0]) * k, 3), round((sub[3] - sub[1]) * k, 3)]


if __name__ == "__main__":
    main()
