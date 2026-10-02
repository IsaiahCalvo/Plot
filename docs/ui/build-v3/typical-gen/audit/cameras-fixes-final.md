# Camera typicals: fixes for the final audit

Date 2026-10-02. Answers `audit/cameras-final.md` (12 defects in 9 regions). Crops in `audit/cameras-fixes-final/`: left Schneider at 400 dpi from his PDF, middle Plot's review SVG at 400 dpi, right the overlay (red Schneider only, blue Plot only, gray both).

## Fixed

**R1, R2. Rock Center dome camera (N2, N3, P1, P2, P5, and P3's camera).** All six use one Schneider picture (75 x 53 px; p95 xref 2080, p96 2106, p97 2131, p99 2213; same pixels, always placed mirrored). His art is a raster, so it is traced once to a new asset, `axisP3265LVrc` (`scripts/typical-gen/camera_art_rc_strokes.py` `P3265LV`, spliced by `camera_art_rc.py --splice`): a straight drum, the 2 px base band and cable tab, the thin band at row 10, the heavy band with its two feet, the short taper to the dome ring, and the half-circle dome. His pale lines (drum sides, taper, dome) keep his gray. To carry that gray, a symbol prim may now have a `stroke` colour (`symbols/types.ts`), and `placeArt` passes it through (`scene-art.ts`). Every Rock Center box that showed this picture now uses it (`scene-regions/rc.json` and the six scenes, `"use": "axisP3265LVrc"`). Crops: `rc-n2.png`, `rc-n3.png`, `rc-p1.png`, `rc-p2.png`, `rc-p5.png`.

**R3. Rock Center P3 pendant kit (②).** Schneider's TQ3101-E picture (p97 xref 2132, 200 x 74 px, placed upside down) is traced to `axisTQ3101Erc`: the socket block and its pins on top, the sloped shoulder rising from the drum to the socket, the set screw, the two drum bands, the drum and the brim. It replaces Axis's flat-topped drawing in P3's MK1 box. The camera under it is the new dome art (R2). Crop: `rc-p3.png`.

**M2, M3. 550 Madison Q1 and Q3 key callouts.** A new lift rule, `keyMoves` in `scene-regions/550.json` (implemented in `lift-scene.py`), moves a key circle and its number onto the swapped Verkada part. ③ now sits on the top edge of the Verkada arm, near the wall, as Schneider's sits on his arm: Q1 down 0.164 in, Q3 down 0.202 in, with the same 0.05 in from circle center to arm edge that he uses. ① now touches the lower-left edge of the Verkada camera, as his touches his camera's corner: Q1 moved (-0.018, -0.109) in, Q3 (-0.026, -0.104) in. ② and ④ did not move. The words beside them did not change. Crops: `550-q1.png`, `550-q3.png`.

**M4. 550 Madison Q2 Hanwha band.** The skeleton trace now also fills areas wider than his strokes (`scene_lift_trace.trace`, skeleton mode with `fillDark`; only Q2 sets it). The heavy black band between body and lower housing and its two tabs are back at his weight. Crop: `550-q2.png`.

## Not changed

- **M1, the 550 Madison typeface (Verdana or DejaVu Sans).** This waits on Isaiah. No font was changed.
- **The Hanwha part names in the P2, Q1 and Q3 key lists.** This is a question for Isaiah, not a defect.
- **Columbia O1's review framing.** The audit lists it as not a defect. It is the review tool's title anchor, not the drawing.

## Checks

- Rebuilt with `scripts/typical-gen/review.mjs` and `SCHNEIDER_DIR`, a few regions at a time: Rock Center N2, N3, P1, P2, P3 and P5; then 550 Q1, Q2 and Q3; then Columbia (all 5), Rock Center O1, P4, Q1, Q2 and R1, and 550 P2 and N1; then Galaxy (all 17). The review files for Columbia, Galaxy, the other Rock Center regions, and 550 P2 and N1 came out byte for byte the same as before. Nothing in them moved.
- Re-lifting 550 Q1, Q2 and Q3 with `lift-scene.py` changes only the moved callouts and Q2's new band fill.
- `npx tsc -p tsconfig.json --noEmit` passes. `npx vitest run --maxWorkers=1 --exclude "**/*walk*"`: 120 files, 1604 tests passed.

## Count per region after the fixes

| Region | Before | After |
|---|---|---|
| rc-n2, rc-n3, rc-p1, rc-p2, rc-p5 | 1 each | 0 |
| rc-p3 | 2 | 0 |
| 550-q1, 550-q3 | 2 each, plus font | font only |
| 550-q2 | 1, plus font | font only |

All 53 regions now pass apart from the 550 Madison font decision: Rock Center 11 of 11, Columbia 5, Galaxy 17, and 550 Madison 20 if Isaiah approves DejaVu Sans.
