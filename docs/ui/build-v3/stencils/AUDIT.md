# Product stencil audit (independent)

Audited 2026-10-01 by an auditor who did not build the library. Every stencil and every view was rendered beside the maker's art at the same scale, with an overlay (stencil in red over the source in gray), and looked at by eye. The builder's `VERIFY.md` was treated as claims only.

How it was done:

- Same-scale sheets for all 53 stencils (source | stencil | overlay, 60 px per inch, the builder's clip boxes): `audit/sheets/<maker>-<id>.png`. Rendered with `scripts/typical-gen/verify-stencils.py` at `STENCIL_PX=60` against `stencil-downloads/`.
- Extra crop pairs where the builder's clip box or source was wrong or missing (my own boxes, or a reference the builder did not use): `audit/*.png`, listed in the table.
- For the 12 stencils marked NOT CHECKED, a public reference was found for 11 (only EEB2 has none with a picture). Four of those references were already in the builder's own download folder (AC43, AX11, AC62 install-guide covers; EPT-10 template; plus the HES 9600 instructions at the builder's cited URL), so "no maker drawing" was wrong for them.
- Current status: Verkada's End-of-Sale list (help.verkada.com) names none of the kept Verkada models; Axis product pages for P3735/37/38, P3747/48, P4705/07/08 are live with no discontinued notice; Edwards 1078C-M and HES 9600 are listed at ADI; dormakaba still lists Argus 40/60/80 (a new Argus V60 now sits beside it).

## Totals

| | Count |
|---|---|
| Stencils audited | 53 (118 views) |
| PASS | 6 (6211, 6300, L9000-case, CM41-E; NS631-E and SV2x pass loosely against 3/4 photos) |
| With defects | 47 (25 major, 22 minor) |
| Outdated model kept | 0 found |

"Major" means it would read wrong on a shop drawing (wrong view, clipped, wrong proportion, invented look, two looks in one stencil). "Minor" means a visible blemish (logo kept, small feature dropped, faceted curve, broken inner line).

## Worst five

1. **Axis multi-sensor views are wrong or clipped.** `axis/multi-p373x` side view: the clip box cuts the camera through the base, so about 0.9 in of housing is missing and the top edge is open with loose vertical stubs (stencil 2.68 in tall; the drawing is about 3.6 in) — `audit/axis-p373x-side-clip.png`. `axis/dual-p470x` "front" is lifted from Axis's rear elevation, so neither lens dome shows; the true front (third elevation, two domes) was not used — `audit/axis-p470x-front-vs-true-front.png`. The 2-lens and 4-lens cameras Isaiah asked for do not read as multi-lens in any front or side view.
2. **`verkada/ptz-cp52` is squashed and blank.** The datasheet photo is fitted into 10.08 x 13.23 in, but the photo's proportions match the 15.98 in height (Verkada draws the 15.98 dimension across it), so the stencil is about 20 % too short for its width. Only one view, no lens window, no lens, no yoke; the dome joint line is broken in the middle — `audit/verkada-cp52-front-trueaspect.png`.
3. **Controllers are invented, and two looks share one stencil.** `verkada/controller-ac43` (AC43 and AX11) and `verkada/AC62` draw an inset frame, a big circle near the top and a slot latch. Verkada's own install-guide covers show orthographic fronts: AC43 has a perforated vent field down the left third, square corners and a round key lock at mid-right; AX11 is a plain door with large corner radii and a small round lock; AC62 has a vent field across the bottom third. AC43 and AX11 look different and should not share a stencil — `audit/verkada-ac43-front.png`, `audit/verkada-ax11-front.png`, `audit/verkada-ac62-front.png`.
4. **Traced Verkada cameras are wobbly and broken, not crisp.** `split-cm42-s` (head oval lost, lens rings become broken polygons, bracket knobs flattened), `multi-ch53` (rings broken, a notch cut into the outer ring, the four heads not shown), `dual-cy53` (lens circles and dome joints open, "back" view is just a second copy of the front perspective), `fisheye-cf83` (rings broken, mount holes dropped), `horn-bz11` plan (jagged housing edges) — `audit/verkada-cm42s-front.png`, `audit/verkada-ch53-bottom.png`, `audit/verkada-cy53-bottom.png`.
5. **Logos and clipped levers on the locks.** SCHLAGE badges are kept on AD-400, LE (twice, plus PRIMUS cylinder text), NDE and both XE360s. AD-400's front lever, and LE's and XE360-exit's side levers, run off the clip box and end open; XE360-exit's side lever tip is replaced by a floating arc, and a door-face line and a heavy blob remain — `audit/schlage-ad400-front.png`, `audit/schlage-le-front.png`, `audit/schlage-le-backside.png`.

Also: the Verkada mark is kept on CD22, CD22-E, CM42 and AC12, and half-kept on CB53 and CR63. `VERIFY.md` claims 53 stencils but its table has 52 rows (TS12 is missing).

The per-stencil table is in `AUDIT-2.md`.
