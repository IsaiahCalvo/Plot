"""Lift Verkada's board fronts into src/document/panel-layout/verkada-board-art.ts.

    python3 scripts/typical-gen/extract-verkada-boards.py "<Access Control Panel PDFs folder>"

The folder is Verkada's A&E download "Access_Control_Panel_PDFs.zip" (verkada.com,
read 2026-10-02): Verkada_AC12_Panel.pdf, _AC42_, _AC62_ and _AX11_, one Illustrator
page each. The pages are drawn 1:1 in points (the AC12 board measures 6.9 in, its
published size; the AX11 page is its 12.6 x 16.3 in box), so 72 points make an inch.

- Line work (gray strokes) is chained and thinned as extract-products.py does, rings
  written as chords become true circles.
- Printed words (dark fills: the terminal names, door numbers) are kept as filled
  outlines, since the PDFs carry no text layer.
- Verkada's logo mark is dropped (LOGO boxes, page points). The model name printed on
  the AC12 and AX11 ("AC12", "AX11") stays: it is the product's name, not a logo.
- Each terminal screw (a ring about 8 points across) gets a name from TERMINALS
  (verkada_board_terminals.py): the board's blocks in reading order, named as
  panel-layout/catalog.ts names them, so a wire can land on the screw it is written to.

Isaiah approved keeping maker art in this private repo; the PDFs stay out of it.
"""
import json
import sys
from pathlib import Path

import pymupdf

sys.path.insert(0, str(Path(__file__).resolve().parent))
from products_geom import chain, round_segs, to_segs  # noqa: E402
from products_vector import true_circles, subpaths, _pts  # noqa: E402
from verkada_board_terminals import ALIASES, EXTRA, TERMINALS, name_screws  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "src/document/panel-layout/verkada-board-art.ts"
PT = 1 / 72
TOL = 0.006  # inches: thinning tolerance (the art prints at a third of its size or less)
BOARDS = ["AC12", "AC42", "AC62", "AX11"]
# Verkada's logo mark, page points (x0, y0, x1, y1): everything drawn wholly inside is dropped.
LOGO = {
    "AC12": [(108, 94, 119, 102)],
    "AC42": [(74, 96, 115, 125)],
    "AC62": [(333, 78, 368, 103)],
    "AX11": [(440, 385, 486, 422)],  # drawn in outline, inside the gray line work: dropped item by item
}


def inside(rect, boxes):
    return any(b[0] <= rect.x0 and rect.x1 <= b[2] and b[1] <= rect.y0 and rect.y1 <= b[3] for b in boxes)


def fill_segs(items, tx):
    """A filled glyph or mark: its items as closed subpaths, page points to inches."""
    segs, last = [], None
    for it in items:
        if it[0] == "re":
            r = it[1]
            segs += [["M", *tx(r.tl)], ["L", *tx(r.tr)], ["L", *tx(r.br)], ["L", *tx(r.bl)], ["Z"]]
            last = None
            continue
        if it[0] == "qu":
            q = it[1]
            segs += [["M", *tx(q.ul)], ["L", *tx(q.ur)], ["L", *tx(q.lr)], ["L", *tx(q.ll)], ["Z"]]
            last = None
            continue
        a = tx(it[1])
        if last != a:
            if segs and segs[-1][0] != "Z":
                segs.append(["Z"])
            segs.append(["M", *a])
        if it[0] == "l":
            segs.append(["L", *tx(it[2])])
            last = tx(it[2])
        else:
            segs.append(["C", *tx(it[2]), *tx(it[3]), *tx(it[4])])
            last = tx(it[4])
    if segs and segs[-1][0] != "Z":
        segs.append(["Z"])
    return segs


def lift(path, model):
    page = pymupdf.open(path)[0]
    draws = [d for d in page.get_drawings() if not inside(d["rect"], LOGO[model])]
    xs = [d["rect"].x0 for d in draws] + [d["rect"].x1 for d in draws]
    ys = [d["rect"].y0 for d in draws] + [d["rect"].y1 for d in draws]
    x0, y0 = min(xs), min(ys)
    size = [round((max(xs) - x0) * PT, 3), round((max(ys) - y0) * PT, 3)]

    def tx(p):
        return (round((p.x - x0) * PT, 4), round((p.y - y0) * PT, 4))

    strokes, seen = {}, set()
    shapes, marks = {}, []

    def place(w, segs, ox, oy):
        """Keep each shape once (a letter, a screw ring, a terminal block repeat on every port) and place it."""
        shape = [[q[0], *(round(v - (ox if i % 2 == 0 else oy), 3) for i, v in enumerate(q[1:]))] for q in segs]
        key = json.dumps([w, [[q[0], *(round(v, 2) for v in q[1:])] for q in shape]])  # the same within 0.01 in
        if key not in shapes:
            shapes[key] = (len(shapes), {"w": w, "segs": shape})
        marks.append([shapes[key][0], round(ox, 3), round(oy, 3)])

    for d in draws:
        if "f" in d["type"] and d.get("fill") is not None:
            # Black and white print: the AC12's orange 12V header boxes become outlines and the
            # white words on them black, as every other printed word.
            fc = d["fill"]
            band = max(fc) - min(fc) > 0.3 and min(d["rect"].width, d["rect"].height) > 10
            if band:
                for sp in subpaths(fill_segs(d["items"], tx)):
                    place(0.18, sp, sp[0][1], sp[0][2])
            else:
                place(0, fill_segs(d["items"], tx), *tx(d["rect"].tl))
            continue
        dark = d.get("color") is not None and max(d["color"]) < 0.4
        items = [it for it in d["items"] if it[0] in "lc" and not inside(pymupdf.Rect(it[1], it[-1]).normalize(), LOGO[model])]
        strokes.setdefault(0.25 if dark else 0.18, []).extend(items)
    for w, items in sorted(strokes.items(), reverse=True):
        segs = true_circles(to_segs(chain(items, tx), tx, TOL, seen), tol=0.006)
        for sp in subpaths(segs):
            place(w, sp, sp[0][1], sp[0][2])
    return {"size": size, "shapes": [v for _, v in shapes.values()], "marks": marks}


def placed(view):
    """Every placed shape as (width, absolute segments), inches."""
    for i, x, y in view["marks"]:
        sh = view["shapes"][i]
        yield sh["w"], [[q[0], *(v + (x if k % 2 == 0 else y) for k, v in enumerate(q[1:]))] for q in sh["segs"]]


def screws(view, d=8.3 * PT, tol=0.15 * PT):
    """Centers of the terminal screw rings (inches), the rings about `d` across."""
    out = []
    for w, sp in placed(view):
        if w:
            pts = _pts(sp)
            if len(sp) < 4 or any(s[0] not in "MC" for s in sp):
                continue
            xs, ys = [q[0] for q in pts], [q[1] for q in pts]
            bw, bh = max(xs) - min(xs), max(ys) - min(ys)
            if abs(bw - d) < tol and abs(bh - d) < tol:
                out.append((round((max(xs) + min(xs)) / 2, 4), round((max(ys) + min(ys)) / 2, 4)))
    return sorted(set(out))


def terminals(model, view, path):
    """{name: (x, y)} inches: the named screws, the hand-placed header terminals and the aliases."""
    if model not in TERMINALS:
        return {}
    d, tol, _, _ = TERMINALS[model]
    named = name_screws(model, screws(view, d * PT, tol * PT))
    page = pymupdf.open(path)[0]
    x0 = min(r.x0 for r in (dr["rect"] for dr in page.get_drawings() if not inside(dr["rect"], LOGO[model])))
    y0 = min(r.y0 for r in (dr["rect"] for dr in page.get_drawings() if not inside(dr["rect"], LOGO[model])))
    for n, (x, y) in EXTRA.get(model, {}).items():
        named[n] = (round((x - x0) * PT, 3), round((y - y0) * PT, 3))
    for a, n in ALIASES.get(model, {}).items():
        named[a] = named[n]
    return named


def main():
    src = Path(sys.argv[1])
    out = {}
    for model in BOARDS:
        path = src / f"Verkada_{model}_Panel.pdf"
        view = lift(path, model)
        view["terminals"] = terminals(model, view, path)
        out[model] = view
        print(f"{model}: {view['size']} in, {len(view['shapes'])} shapes placed {len(view['marks'])} times, {len(view['terminals'])} terminals")
    body = json.dumps(out, separators=(",", ":"))
    OUT.write_text(
        "/* Generated by scripts/typical-gen/extract-verkada-boards.py from Verkada's A&E board fronts. Real inches. Do not edit. */\n"
        'import type { BoardArt } from "./board-art.ts";\n\n'
        f"export const VERKADA_BOARD_ART: Record<\"AC12\" | \"AC42\" | \"AC62\" | \"AX11\", BoardArt> = {body};\n")
    print(f"wrote {OUT.relative_to(ROOT)} ({OUT.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
