# Camera typicals: final independent audit

Date 2026-10-02. Branch `claude/gallant-brahmagupta-12ilw6` at `912169c`. Auditor did not build these typicals and did not read the fixers' logs as evidence.

## Method

- Fresh render: `scripts/typical-gen/review.mjs` with `SCHNEIDER_DIR` set, run in three batches (Rock Center and Columbia, then `REVIEW_ONLY=550`, then `REVIEW_ONLY=gx`). 53 regions: Rock Center 11, Columbia 5, 550 Madison 20, Galaxy 17. The regenerated review files match the committed ones byte for byte (`git status` clean).
- Schneider: each region's rect rendered from the source PDF with PyMuPDF at 400 dpi. Plot: each `review/<region>-plot.svg` rendered at 400 dpi in Playwright (`/opt/pw-browsers/chromium`, device scale 2).
- Every region compared three ways: (1) ink present on one side with no ink on the other within 9 px (0.02 in), boxed and viewed as Schneider / Plot / overlay crops; (2) blurred gray-level difference, to catch fills, hatches and stipple below the ink threshold; (3) ink-weight ratio per 0.5 in tile, to catch line weight and dashed-versus-solid changes. Every flagged box was then read by eye, and the drawing half of every region was read side by side.
- Allowed differences applied: device swap, crisp vector art with the same outline, size and position, the approved text formatting, Carlito and Liberation Sans, the approved Verkada CY53/CH53 art and mounts on 550 P2 and Q1 (and Q3, which shares Q1's parts), and the ruling that revision clouds and deltas are not carried into library typicals.

Crop pairs are in `audit/cameras-final/` (left Schneider, middle Plot, right overlay: red is Schneider only, blue is Plot only).

## Results by set

| Set | Regions | Pass | With defects |
|---|---|---|---|
| Rock Center (SE-011) | 11 | 5 (O1, P4, Q1, Q2, R1) | 6 (N2, N3, P1, P2, P3, P5) |
| Columbia Site O | 5 | 5 | 0 |
| 550 Madison | 20 | 0 strictly; 17 if Isaiah approves DejaVu Sans | Q1, Q3 (callouts), Q2 (art); all 20 (font) |
| Galaxy Core and Shell | 17 | 17 | 0 |

Columbia and Galaxy are line-for-line lifts. The only differences found are the revision clouds and deltas (allowed), anti-aliasing, and sub-pixel title width. Wall hatches, stipple, ceilings, conduits, callouts, arrowheads, key lists, notes, wiring columns, junction boxes, label boxes and cable codes all land on Schneider's ink.

## Defects

### Rock Center

**R1. Dome camera side view: body outline (N2, P2, P5).** *Where:* camera ① on the wall, left of the junction box. *Schneider:* a straight-sided drum with dark trim bands at the top and bottom of the body, and a dome. *Plot:* the Axis P3265-LV maker drawing. The body tapers toward the wall, the dark trim bands are gone, and the inner lines fall in different places. The overall box is right; the silhouette is not. *Fix:* trace Schneider's drum outline and bands, or fit the maker drawing so its sides are straight where his are. Crops: `rc-n2-dome-side.png`, `rc-p2-dome-side.png`, `rc-p5-dome-side.png`.

**R2. Dome camera seen from below the ceiling: body outline (N3, P1).** *Where:* camera ① under the back box. *Schneider:* a straight drum with one heavy band across it and two dark feet at the bottom corners, then a pale dome. *Plot:* a flared skirt that narrows at the bottom, a single thin line where his heavy band is, no feet, and a dark-lined dome. *Fix:* as R1. Crops: `rc-n3-dome-bottom.png`, `rc-p1-dome-bottom.png`.

**R3. P3 pendant kit and camera (P3).** *Where:* ② pendant and ① camera under the wall arm. *Schneider:* the pendant has a sloped shoulder that rises from the drum to the arm's socket. Below the brim, the camera is a straight drum with a heavy band and dark feet, and a wide pale dome. *Plot:* the pendant top is flat, with a small step, and sits about 0.04 in lower at the shoulder. The camera body tapers, and the band and feet are missing (as in R2). *Fix:* fit the pendant top to his shoulder line, and fix the camera as in R2. Crop: `rc-p3-pendant-camera.png`.

All three are device-art outline problems. Layout, walls, hatch, ceiling, conduit, callouts, notes and wiring match in all eleven Rock Center regions.

### 550 Madison

**M1. Typeface (all 20).** Schneider sets every word in Verdana. Plot uses DejaVu Sans, scaled to Verdana's run widths. Words, line breaks, positions and sizes match, but the glyphs differ: DejaVu is narrower, and its en dash in the titles ("Camera – Surface…") is visibly shorter. DejaVu Sans is not one of the approved substitutes (PROTOCOL item 4). This is one decision for Isaiah, not 20 fixes. Crop: `550-font.png`.

**M2. Q1 key callouts no longer sit on their parts.** *Where:* left of the wall. *Schneider:* ③ sits on the wall arm, ② on the cap, and ① touches the bottom of the camera. *Plot:* the Verkada arm is drawn lower than Schneider's arm, but ③ stayed where his arm was, so it now floats in empty space above the arm. ① floats about 0.1 in below the camera. *Fix:* put ③ on the Verkada arm and ① on the camera's lower edge. The words beside them do not change. Crop: `550-q1-callouts.png`.

**M3. Q3: the same as M2.** ③ floats above the Verkada arm and ① floats below the camera. ② and ④ are fine. Crop: `550-q3-callouts.png`.

**M4. Q2 traced Hanwha art (minor).** *Where:* camera ① under the mount. *Schneider:* a heavy black band between the body and the lower housing, with two short tabs. *Plot:* a thin line, and the tabs are lighter. The outline and size match. *Fix:* restore the band weight and the tabs. Crop: `550-q2-art.png`.

P2 passes. Its Verkada art, the cable through the arm into the camera, and callouts ① to ④ all read the way Schneider's do.

**Question for Isaiah (not counted).** On P2, Q1 and Q3 the key lists still name Hanwha parts (PNM-7000VD, PNM-9080VQ, SBP-329HM, SBP-300WM, SBP-300KM), while the drawing shows Verkada CY53/CH53 parts. If the swap is meant to be a real device swap, the key words should follow the art.

## Not defects (noted for the review tool)

- Columbia O1's review crop is framed about 7 px (0.02 in) to the right of Schneider's. Every line, the title included, is offset by the same amount, so the problem is the title anchor in `review-cameras.mjs` (`[987.9, 35.88]`), not the drawing. With the offset removed, O1 matches line for line. Crop: `col-o1-framing.png`.
- Column rules between details are drawn once per pair of columns, by the column on the left (Columbia N1 and N2, N2 and N3, N3 and O1). This matches the sheet.
- Galaxy N8's title is about 1 px off, from sub-pixel glyph widths. Not visible.

## Count per region

| Region | Defects | Region | Defects | Region | Defects |
|---|---|---|---|---|---|
| rc-n2 | 1 (R1) | 550-n1..n7 | font only | gx-n1..n14 | 0 |
| rc-n3 | 1 (R2) | 550-o1..o4 | font only | gx-o1 | 0 |
| rc-p1 | 1 (R2) | 550-p1 | font only | gx-n16 | 0 |
| rc-p2 | 1 (R1) | 550-p2 | font only | gx-n17 | 0 |
| rc-p3 | 2 (R3 pendant, camera) | 550-q1 | 2 (M2) + font | col-n1 | 0 |
| rc-p4 | 0 | 550-q2 | 1 (M4) + font | col-n2 | 0 |
| rc-p5 | 1 (R1) | 550-q3 | 2 (M3) + font | col-n3 | 0 |
| rc-q1 | 0 | 550-r1, s1 | font only (clouds allowed) | col-o1 | 0 |
| rc-q2 | 0 | 550-e1, e2 | font only | col-o2 | 0 |
| rc-o1, rc-r1 | 0 | | | | |

Totals: 12 defects in 9 regions (Rock Center 7 in 6 regions, 550 Madison 5 in 3 regions), plus one open font decision covering all 20 550 regions. 27 of 53 regions pass outright (Rock Center 5, Columbia 5, Galaxy 17). 44 of 53 pass if Isaiah approves DejaVu Sans.

## Worst five

1. 550 Q1: callout ③ floats over empty space and ① has come off the camera (M2).
2. 550 Q3: the same (M3).
3. Rock Center P3: the pendant shoulder and the camera body do not follow Schneider's outline (R3).
4. 550, all 20 regions: DejaVu Sans stands in for Verdana without approval (M1).
5. Rock Center N2, P2, P5 (and N3, P1 from below): the dome camera body is tapered and has lost Schneider's trim bands (R1, R2).
