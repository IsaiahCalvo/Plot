# 550 Madison camera typicals: fix round 2

Date 2026-10-02. Answers `cameras-550.md` and `cameras-550-regions.md` (253 defects, 0 of 20 passing).

## What changed

**Round 1 (WIP commit, picked up here).** All twenty 550 typicals now draw from lifted Schneider scenes (`scenes/550-*.ts`, made by `scripts/typical-gen/lift-scene.py` from `scene-regions/550.json`), each with the sheet's numbered Notes column on its right. This replaces the shared SE-011 template, so the shared defects C1 to C11 and the per-region lists go away together: titles and line breaks, Verdana sizes (drawn in DejaVu Sans), the Mounting Details block, slab, J-hooks, A1, ceiling-over-wall, wall construction and stipple, dimensions, callouts and arrowheads, key list, and 550's own wiring column with the 8-pin and RJ45 arrows and captions.

**Round 2 (this pass).**
1. Merged `claude/gallant-brahmagupta-12ilw6`. Its Verkada art for P2 and Q1 (CY53-E and CH53-E side views, Verkada arm and caps) was hidden by the lifted scenes, which kept Schneider's traced pictures. P2 and Q1 now swap those parts (`sceneSwap`), so the Verkada art is drawn.
2. Q1 had one picture box for camera, cap and arm. `lift-scene.py` now takes a `rect` on an art entry. Q1 gets three boxes: camera, cap and arm. They are sized to one scale: the camera fills Schneider's outline width, the cap's thread meets the camera's axis, and the arm plate sits on the wall over the conduit. P2's three boxes are placed the same way. See `cameras-550-fixes-2/550-p2-art.png` and `550-q1-art.png`.
3. Schneider's cable line through his arm is left off Q1 and Q3. It ran outside the Verkada arm. P2 keeps its line because the same path also carries the riser inside the junction box.
4. Q3 has the same camera, cap and arm as Q1, and its trace was broken: no dome, and the arm was only a loose outline. It now uses Q1's Verkada art in the same way. The corner bracket ④ is still Schneider's own line work. See `550-q3-art.png`.
5. `review.mjs`: `REVIEW_ONLY=550` is shorthand for every `cam-550-*` region. The base branch's per-region list still works.

## Check (400 dpi)

`scene-check.mjs` was run at 400 dpi on all 20 regions. A second pass flagged ink on one side with no ink on the other within 9 px (about 1.6 pt):
- 17 regions: nothing beyond glyph-shape differences between DejaVu and Verdana, such as the `/` and `(` shapes in O2 and E1.
- R1 and S1: only Schneider's revision clouds and delta 2, which are left off.
- P2, Q1 and Q3: the Verkada device art, as Isaiah asked.
- No 550 typical re-sets any bound word. Every word is Schneider's.

## Open (need Isaiah)

- DejaVu Sans in place of Verdana. It is not one of the approved substitutes.
- The revision clouds and delta 2 in R1 and S1 are left off.
- Applying Verkada art to Q3 (same products as Q1). If he wants only P2 and Q1, remove `sceneSwap` from M550_Q3. Schneider's trace then comes back.
- P1 and Q2 still use Schneider's traced Hanwha pictures, which match his outline.

## Count

Structural defects left: 0 of 20 regions. Open items for sign-off: the four above.
