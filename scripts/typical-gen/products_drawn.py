"""Stencils drawn from published dimensions (inches, y down), for products with no public vector drawing.

Each archetype takes the entry's "params" and returns {view: [shape, ...]};
shapes are those of products_geom.shape_segs. The first shape of a view is its
outline (heavier line). Only the published sizes are taken as fact; inner
detail (lens, LED, seams) is schematic and placed proportionally.
"""


def _box_side(d, h, r=0.08, plate=0.0):
    s = [["rrect", 0, 0, d, h, r]]
    if plate:
        s.append(["line", plate, 0, plate, h])
    return s


def panel(w, h, d, **_):
    """Wall enclosure (controller, power supply): door seam, latch, side with hinge line."""
    i = min(w, h) * 0.06
    return {
        "front": [["rrect", 0, 0, w, h, 0.25], ["rect", i, i, w - 2 * i, h - 2 * i],
                  ["circle", w / 2, h * 0.18, min(w, h) * 0.05], ["rrect", w - i - 0.6, h / 2 - 0.5, 0.25, 1.0, 0.1]],
        "side": _box_side(d, h, 0.2, plate=d * 0.15),
    }


def reader(w, h, d, lens=0.0, led=True, **_):
    """Wall/mullion device: reader, keypad, intercom, sensor puck. Optional camera lens."""
    s = [["rrect", 0, 0, w, h, min(w, h) * 0.15]]
    if led:
        s.append(["rrect", w * 0.3, h * 0.08, w * 0.4, max(h * 0.015, 0.06), 0.03])
    if lens:
        s += [["circle", w / 2, h * 0.2, lens], ["circle", w / 2, h * 0.2, lens * 0.45]]
    s.append(["circle", w / 2, h * (0.55 if lens else 0.5), min(w, h) * 0.18])
    return {"front": s, "side": _box_side(d, h, min(d, h) * 0.12, plate=d * 0.2)}


def dome(dia, h, plate=0.35, side_w=None, **_):
    """Ceiling dome / fisheye / multisensor, drawn base up (as mounted)."""
    def view(w):
        housing = (h - plate) * 0.5
        dome_h = h - plate - housing
        return [["rect", 0, 0, w, plate],
                ["poly", 0.02 * w, plate, 0.98 * w, plate, 0.88 * w, plate + housing, 0.12 * w, plate + housing],
                ["halfdown", w / 2, plate + housing, w * 0.36, dome_h]]
    return {"front": view(dia), "side": view(side_w or dia)}


def ptz(dia, h, cap=2.75, **_):
    """Pendant PTZ: pendant cap and tube, cylinder body, dome ball."""
    tube = h * 0.22
    body = h * 0.45
    ball = h - tube - body
    s = [["rect", dia * 0.3, 0, dia * 0.4, cap * 0.35], ["rect", dia * 0.42, cap * 0.35, dia * 0.16, tube - cap * 0.35],
         ["rrect", 0, tube, dia, body, 0.4], ["halfdown", dia / 2, tube + body, dia * 0.4, ball]]
    return {"front": s, "side": [list(x) for x in s]}


def horn(w, h, l, **_):
    """Horn speaker: rectangular mouth (front) and flared side with wall bracket."""
    return {
        "front": [["rrect", 0, 0, w, h, 0.6], ["rrect", w * 0.12, h * 0.15, w * 0.76, h * 0.7, 0.3]],
        "side": [["poly", 0, 0, l * 0.25, h * 0.32, l * 0.85, h * 0.32, l * 0.85, h * 0.68, l * 0.25, h * 0.68, 0, h],
                 ["rect", l * 0.85, h * 0.25, l * 0.15, h * 0.5]],
    }


def ceiling_speaker(dia, h, cut, **_):
    """In-ceiling speaker: bezel (bottom view) and can above the tile (side)."""
    return {
        "bottom": [["circle", dia / 2, dia / 2, dia / 2], ["circle", dia / 2, dia / 2, dia * 0.42]],
        "side": [["rect", 0, h - 0.25, dia, 0.25], ["rect", (dia - cut) / 2, 0, cut, h - 0.25]],
    }


def box_speaker(w, h, d, **_):
    return {"front": [["rrect", 0, 0, w, h, 0.4], ["circle", w / 2, h / 2, min(w, h) * 0.35]],
            "side": _box_side(d, h, 0.3, plate=0.4)}


def maglock(l, h, d, arm_l, arm_h, arm_d, **_):
    """Surface maglock housing with its armature plate drawn below (front), end view with both."""
    gap = 0.12
    x = (l - arm_l) / 2
    return {
        "front": [["rect", 0, 0, l, h], ["line", 0.4, h * 0.2, 0.4, h * 0.8], ["line", l - 0.4, h * 0.2, l - 0.4, h * 0.8],
                  ["rect", x, h + gap, arm_l, arm_h]],
        "side": [["rect", 0, 0, d, h], ["rect", d + gap, (h - arm_h) / 2, arm_d, arm_h]],
    }


def exit_device(l, rail_h, case_l, case_h, proj, **_):
    """Rim exit device: end cap, rail with push pad, mechanism case (front); end view (side)."""
    cy = (case_h - rail_h) / 2
    return {
        "front": [["rect", 0, cy, l - case_l, rail_h], ["rect", l - case_l, 0, case_l, case_h],
                  ["rect", 0, cy, 1.25, rail_h], ["rrect", 2.5, cy + rail_h * 0.18, l - case_l - 3.5, rail_h * 0.64, 0.15]],
        "side": [["rrect", 0, 0, proj, case_h, 0.2], ["line", proj * 0.55, 0, proj * 0.55, case_h]],
    }


def strike_mortise(w, h, d, body_h, **_):
    """Mortise electric strike: faceplate with keeper (front), faceplate and body in the frame (edge)."""
    return {
        "front": [["rrect", 0, 0, w, h, 0.06], ["rect", w * 0.25, h * 0.33, w * 0.5, h * 0.34],
                  ["circle", w / 2, h * 0.09, 0.1], ["circle", w / 2, h * 0.91, 0.1]],
        "side": [["rect", 0, 0, 0.125, h], ["rect", 0.125, (h - body_h) / 2, d - 0.125, body_h]],
    }


def plate(w, h, d, button=0.0, **_):
    """Single-gang wall plate device (REX button): plate, square button, side with box depth."""
    s = [["rrect", 0, 0, w, h, 0.08], ["circle", w / 2, 0.25, 0.06], ["circle", w / 2, h - 0.25, 0.06]]
    if button:
        s.append(["rrect", (w - button) / 2, (h - button) / 2, button, button, 0.15])
    return {"front": s, "side": [["rect", 0, 0, 0.1, h], ["rect", 0.1, (h - button) / 2, d - 0.1, button]]}


def cylinder(dia, l, **_):
    """Recessed door contact: round face (front), cylinder in the frame (side)."""
    return {"front": [["circle", dia / 2, dia / 2, dia / 2], ["circle", dia / 2, dia / 2, dia * 0.3]],
            "side": [["rect", 0, 0, l, dia], ["line", 0.06, 0, 0.06, dia]]}


def hinge(w, h, leaf_t=0.134, knuckles=5, **_):
    """Full-mortise power transfer hinge, open (front) with knuckles and wire channel; edge view."""
    k = h / knuckles
    s = [["rect", 0, 0, w, h], ["line", w / 2, 0, w / 2, h]]
    s += [["line", w / 2 - 0.2, k * i, w / 2 + 0.2, k * i] for i in range(1, knuckles)]
    s += [["circle", w * 0.22, h * f, 0.12] for f in (0.15, 0.5, 0.85)] + [["circle", w * 0.78, h * f, 0.12] for f in (0.15, 0.5, 0.85)]
    return {"front": s, "side": [["rect", 0, 0, leaf_t * 2 + 0.5, h], ["line", leaf_t, 0, leaf_t, h]]}


def turnstile(w, h, l, **_):
    """Waist-high optical turnstile cabinet with glass wing (front), plan length (side)."""
    return {
        "front": [["rrect", 0, 0, w, h, 0.5], ["rect", w * 0.15, h * 0.08, w * 0.7, 0.4],
                  ["poly", w, h * 0.25, w + w * 1.6, h * 0.25, w + w * 1.6, h * 0.7, w, h * 0.7]],
        "side": [["rrect", 0, 0, l, h, 0.5], ["line", 0, h * 0.12, l, h * 0.12]],
    }


ARCHETYPES = {f.__name__: f for f in (panel, reader, dome, ptz, horn, ceiling_speaker, box_speaker, maglock,
                                      exit_device, strike_mortise, plate, cylinder, hinge, turnstile)}


def drawn_views(entry):
    if "archetype" in entry:
        return ARCHETYPES[entry["archetype"]](**entry["params"])
    return entry["views"]
