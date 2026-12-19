"""Terminal names for the screws of Verkada's board fronts (extract-verkada-boards.py).

Screws are grouped into columns (same x), each column split into blocks where the gap
between screws is wider than a screw pitch. A board's BLOCKS list names the blocks in
order: columns left to right, blocks top to bottom, then any row of screws (the AC62's
fire alarm strip) left to right. Names follow panel-layout/catalog.ts: a door port's
terminal is "Door n <word>", a shared one is its catalog word ("12V+ (AUX)", "FAI L").
"""
from collections import defaultdict

GAP = 0.25  # inches: a wider gap between screws starts a new block


def door(n, words):
    return [f"Door {n} {w}" for w in words]


WIEGAND = ["D0", "D1", "RLED", "GLED"]
WIEGAND6 = ["+ (Wiegand)", "- (Wiegand)", *WIEGAND]
RS485 = ["+", "-", "A", "B"]
RELAY = ["NC", "COM", "NO"]
REX = ["REX1", "GND (REX1)", "REX2", "GND (REX2)", "DPI", "GND (DPI)"]


def ac42():
    left, right = [["AUX1 NC", "AUX1 COM", "AUX1 NO", "AUX2 NC", "AUX2 COM", "AUX2 NO"]], [["12V+ (AUX)", "12V- (AUX)", "AUX IN1", "GND (AUX IN1)", "AUX IN2", "GND (AUX IN2)"]]
    for n in range(1, 5):
        left += [door(n, WIEGAND), door(n, RS485)]
        right += [door(n, RELAY), door(n, REX)]
    left.append(["FAI NC", "FAI COM", "FAI NO"])
    right.append(["FAI L", "FAI L (2)", "FAI FP", "FAI F-", "FAI F+"])
    return left + right


def ac62():
    def side(doors, aux):
        a, b = [], []  # a: the outer column (relay, REX); b: the inner (RS-485, Wiegand)
        for n in doors:
            a += [door(n, RELAY), door(n, REX)]
            b += [door(n, RS485), door(n, WIEGAND6)]
        k = aux[-1]
        a.append([f"12V+ ({aux})", f"12V- ({aux})", f"24V+ ({aux})", f"24V- ({aux})", f"AUX IN{k}", f"GND (AUX IN{k})"])
        b.append([f"{aux} RS-485 {w}" for w in RS485] + [f"Out{k} {w}" for w in RELAY])  # one strip, no gap
        return a, b

    a1, b1 = side(range(1, 9), "AUX1")
    a2, b2 = side(range(9, 17), "AUX2")
    fai = [["FAI+", "FAI-", "FAI P", "FAI L", "FAI L (2)", "FAI NC", "FAI COM", "FAI NO"]]
    return a1 + b1 + b2 + a2 + fai


def ac12():
    left = [door(1, WIEGAND), door(1, RS485), door(1, [*RELAY, "REX1", "GND (REX1)", "DPI", "GND (DPI)"])]
    right = [[f"Reader 2 {w}" for w in WIEGAND], [f"Reader 2 {w}" for w in RS485],
             ["AUX NC", "AUX COM", "AUX NO", "Door 1 REX2", "Door 1 GND (REX2)", "AUX", "GND (AUX)"]]
    return left + right


# model: (screw ring across, points; tolerance; lowest x a terminal sits at, inches; blocks)
TERMINALS = {
    "AC12": (5.7, 0.25, 0.5, ac12()),
    "AC42": (8.5, 0.25, 1.5, ac42()),
    "AC62": (7.7, 0.25, 0.0, ac62()),
}
# The 12 V header the AC12 prints at its top (In + −, Out + −) has no screw ring: its
# terminals are placed by hand, page points of Verkada_AC12_Panel.pdf.
EXTRA = {"AC12": {"12V In +": (298.5, 199.5), "12V In -": (305.5, 199.5), "12V Out +": (321.5, 199.5), "12V Out -": (328.5, 199.5)}}
# Words the typicals land on that mean another terminal on this board.
ALIASES = {
    "AC12": {"12V+ (AUX)": "12V Out +", "12V- (AUX)": "12V Out -", "12V+ (AUX; AC12: 12V Out +)": "12V Out +", "12V- (AUX; AC12: 12V Out -)": "12V Out -"},
    "AC42": {"12V+ (AUX; AC12: 12V Out +)": "12V+ (AUX)", "12V- (AUX; AC12: 12V Out -)": "12V- (AUX)"},
    "AC62": {"12V+ (AUX; AC12: 12V Out +)": "12V+ (AUX1)", "12V- (AUX; AC12: 12V Out -)": "12V- (AUX1)", "12V+ (AUX)": "12V+ (AUX1)", "12V- (AUX)": "12V- (AUX1)"},
}


def blocks(screws, min_x):
    cols = defaultdict(list)
    for x, y in screws:
        if x >= min_x:
            cols[round(x, 1)].append((x, y))
    out, row = [], []
    for key in sorted(cols):
        pts = sorted(cols[key], key=lambda p: p[1])
        if len(pts) < 3:
            row += pts
            continue
        run = [pts[0]]
        for p in pts[1:]:
            if p[1] - run[-1][1] > GAP:
                out.append(run)
                run = []
            run.append(p)
        out.append(run)
    if row:
        out.append(sorted(row))
    return out


def name_screws(model, screws):
    """{terminal name: (x, y)} for one board, or an error naming the first block that does not fit."""
    _, _, min_x, names = TERMINALS[model]
    found = blocks(screws, min_x)
    if [len(b) for b in found] != [len(n) for n in names]:
        raise SystemExit(f"{model}: screw blocks {[len(b) for b in found]} do not match the names {[len(n) for n in names]}")
    return {n: (round(x, 3), round(y, 3)) for b, ns in zip(found, names) for (x, y), n in zip(b, ns)}
