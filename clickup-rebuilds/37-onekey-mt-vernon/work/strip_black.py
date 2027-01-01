"""Drop the electrician's black ink from a vector plan page, keep the architect's gray.

Usage: python3 -I strip_black.py in.pdf out.pdf page[,page...]
Paths stroked or filled pure black and text filled pure black are dropped.
Gray (the architect's walls, room names) and colours stay.
"""
import sys
import pikepdf
from pikepdf import Operator, Name

src, dst, pages = sys.argv[1], sys.argv[2], [int(x) for x in sys.argv[3].split(",")]

PAINT = {"S", "s", "f", "F", "f*", "B", "B*", "b", "b*"}
TEXT_SHOW = {"Tj", "TJ", "'", '"'}


def is_black(op, operands):
    vals = [float(v) for v in operands if isinstance(v, (int, float, pikepdf.objects.Object)) and not isinstance(v, Name)]
    try:
        vals = [float(v) for v in operands]
    except Exception:
        return None
    if op in ("G", "g"):
        return vals[0] < 0.05
    if op in ("RG", "rg"):
        return max(vals) < 0.05
    if op in ("K", "k"):
        return vals[3] > 0.95 and max(vals[:3]) < 0.05
    if op in ("SC", "SCN", "sc", "scn"):
        if len(vals) == 1:
            return vals[0] < 0.05
        if len(vals) == 3:
            return max(vals) < 0.05
        if len(vals) == 4:
            return vals[3] > 0.95
    return None


def filter_stream(instrs, seen_forms, pdf):
    out = []
    stack = []
    stroke_black = True  # PDF default colour is black
    fill_black = True
    path = []
    for operands, op in instrs:
        o = str(op)
        if o == "q":
            stack.append((stroke_black, fill_black))
        elif o == "Q":
            if stack:
                stroke_black, fill_black = stack.pop()
        elif o in ("G", "RG", "K", "SC", "SCN"):
            b = is_black(o, operands)
            if b is not None:
                stroke_black = b
        elif o in ("g", "rg", "k", "sc", "scn"):
            b = is_black(o, operands)
            if b is not None:
                fill_black = b
        elif o in ("CS",):
            stroke_black = True
        elif o in ("cs",):
            fill_black = True
        if o in ("m", "l", "c", "v", "y", "h", "re"):
            path.append((operands, op))
            continue
        if o in PAINT or o == "n":
            stroked = o in ("S", "s", "B", "B*", "b", "b*")
            filled = o in ("f", "F", "f*", "B", "B*", "b", "b*")
            drop = (stroked and stroke_black and (not filled or fill_black)) or (filled and not stroked and fill_black)
            if drop:
                out.extend(path)
                out.append(([], Operator("n")))
            else:
                out.extend(path)
                out.append((operands, op))
            path = []
            continue
        if o in ("W", "W*"):
            out.extend(path)
            path = []
            out.append((operands, op))
            continue
        if o in TEXT_SHOW and fill_black:
            continue
        if o == "Do":
            name = operands[0]
            out.append((operands, op))
            continue
        out.append((operands, op))
    return out


pdf = pikepdf.open(src)
keep = []
for i in pages:
    page = pdf.pages[i]
    instrs = pikepdf.parse_content_stream(page)
    new = filter_stream(instrs, set(), pdf)
    page.Contents = pdf.make_stream(pikepdf.unparse_content_stream(new))
    # Forms the page draws (blocks): filter them too.
    res = page.Resources.get("/XObject", {})
    for name, xo in list(res.items()):
        if xo.get("/Subtype") == "/Form":
            try:
                fi = pikepdf.parse_content_stream(xo)
                xo.write(pikepdf.unparse_content_stream(filter_stream(fi, set(), pdf)))
            except Exception as e:
                print("form", name, e)
out = pikepdf.new()
for i in pages:
    out.pages.append(pdf.pages[i])
out.save(dst)
print("wrote", dst)
