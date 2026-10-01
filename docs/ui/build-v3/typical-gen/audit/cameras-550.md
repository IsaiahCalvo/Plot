# Audit: 550 Madison camera typicals (cam-550-*)

Auditor: independent (did not build these). Date 2026-10-01. Protocol: `audit/PROTOCOL.md`; rule: `docs/spec/v2/typicals-decisions.md`, "Fidelity rule".

## Method

- Schneider: `550 Madison - Security Shop Drawing Submittal Rev2 - 2021-04-28 - 77 pages.pdf`, pages 66 to 72. These pages carry `/Rotate 90`, so each page was rendered whole at 300 dpi in its displayed orientation (1224 x 792 pt) and cut on the displayed column rects from `scripts/typical-gen/review-cameras.mjs`.
- Plot: `review/cam-550-<code>-plot.svg`, rendered in Chromium (`/opt/pw-browsers/chromium-1194`) at 300 dpi, the same framing. Pixel sizes match to 1 px.
- I compared each region three ways: side by side, as a red/blue overlay (red is Schneider only, blue is Plot only), and as high-zoom tiles. I also checked the PDF text spans (font, size) and the SVG text and stroke attributes.
- Crop pairs are in `audit/cameras-550/`, Schneider on the left and Plot on the right. Each region has three: `<code>-title.png`, `<code>-mount.png` (mounting view, key list, notes) and `<code>-wiring.png`. Zoomed pairs for specific defects: `n2-ceiling-wall-zoom.png`, `n5-ceiling-wall-zoom.png`, `s1-zoom.png`, `e2-zoom.png`, `e1-wiring-zoom.png`, `r1-wiring-zoom.png`, `n1-rj45-arrows-zoom.png`, `p1-notes-clipped.png`, `o3-bottom-truncated.png`.

## Verdict

**No region passes.** These typicals are not one-to-one with 550 Madison. Plot draws every 550 camera with one generic template: a SE-011-style mounting view and SE-011's wiring column. 550's mounting views, wall and ceiling construction, dimensions, callout set, text sizes and wiring column are all replaced. The four "justified" notes in `manifest.json` do not hold up:

- **Art ("the maker's vector line work, scale one per view").** Crisp vector art is allowed only at Schneider's outline, size and position. Plot draws the cameras at about half of Schneider's size, in other places, sometimes with parts detached (C7). Rejected.
- **Callouts ("chosen by the collision-free placer, a little off").** This is not "a little off". The callout set itself changes: words are dropped and reworded, and arrowheads and leader style change (C9). Rejected.
- **Wiring ("SE-011's N1 boxes for every job").** 550's wiring column has its own boxes, the "8-pin Modular Jack" and "RJ45 Connector" arrows, and its own captions. Swapping in another job's column breaks the rule outright (C11). Rejected.
- **Render ("CAD stacks lines, widths same in print").** Partly true for line weight. It does not explain any of the defects listed here. It also does not cover the text-size changes (C2).

## Shared defects (apply to the regions listed in each)

**C1. Title.** All 20 regions. *Where:* top of the column. *Schneider:* Verdana Bold 8 pt, centered, two lines broken after "Camera –" or the family phrase, with the mount name on line 2 (for example "Camera Type N1: Interior Fixed Dome Network Camera –" / "Recessed Ceiling Mount"). *Plot:* bold Arial at 10 pt (0.1383 in), broken in a different place ("…Camera – Recessed" / "Ceiling Mount"). The line is wider than the column, so its first and last letters are cut off ("amera Type N1 … Recess"). *Fix:* use Schneider's size and line breaks. The face is covered in C2.

**C2. Typeface and text sizes.** All 20. *Schneider:* Verdana for every word. Labels and callouts are 6 pt, the key list is 8 pt, "C-YY-ZZ" is 4 pt, "Mounting Details:" is Verdana Bold 6 pt, and "Refer to…" is Verdana Italic 6 pt. *Plot:* Arial or Liberation Sans for everything. Callouts are 5 pt (0.07 in), the key list is 5 pt instead of 8 pt, and "IP Camera" is 6 pt. Verdana is not one of the approved substitutions (only Carlito and Liberation Sans are). *Fix:* use Verdana metrics (Isaiah must approve a substitute such as DejaVu Sans) and match each size.

**C3. Mounting Details block and notes.** All 20. *Schneider:* the bold "Mounting Details:" and the italic "Refer to camera mounting instructions for additional information" sit directly under the title, above the drawing. "Final camera location…" is numbered Note 1 in the sheet-level "Notes:" block at the right edge of the page (x ≈ 954 pt), not in the column. *Plot:* adds a bold subtitle under the title that Schneider does not have ("Recessed Ceiling Mount" and so on). It moves "Mounting Details" below the key list, sets "Refer to…" upright instead of italic, and copies the sheet notes into every column without their numbers. *Fix:* match Schneider's block and its position. Keep sheet notes on the sheet, numbered.

**C4. Ceiling slab, J-hooks and home-run.** All except S1, E1 and E2. *Schneider:* a hatched "Ceiling Slab" line. Two J-hooks hang from it with "J-Hook Cable Manager" and a filled arrow. The cable runs through them with an "A1" tag and a "To Network Switch" label on a straight horizontal line. *Plot:* no J-hooks and no "J-Hook Cable Manager" anywhere (the SVGs contain no such text). The cable is a free-hand S-curve with a small circle and no A1. In the wall types the slab is missing. The ceiling types draw a 45° hatched band labelled in bold italic. *Fix:* draw Schneider's slab, both J-hooks, the A1 tag and the straight home-run.

**C5. How the finished ceiling meets the wall.** Applies to the wall types N2, N3, N4, N5, N7, O2, O3, O4, P2, Q1, Q3 and R1. *Schneider:* the finished "Ceiling" is a thin board that runs straight over the wall. The wall stops at the underside of the ceiling. The ¾" conduit, drawn dashed, rises from the box through the ceiling to the J-hooks (see `n2-ceiling-wall-zoom.png` and `n5-ceiling-wall-zoom.png`). *Plot:* the wall rectangle runs up past the ceiling to the top of the view, and the "Finished Ceiling" board stops against the wall face. This is the "ceiling dies into the wall" difference Isaiah noticed. *Fix:* run the ceiling over the wall and stop the wall at the ceiling, as Schneider does.

**C6. Wall construction.** Same wall types, plus E1 and E2. *Schneider:*
- N2, N5, N7, O4 and P2: a hatched "Finished Wall" double line, a stud cavity holding the box, and a hatched "Wall Slab" line.
- N3 and O2: a dot-stippled "Existing Wall".
- N4, O3, Q1 and Q3: a stippled wall labelled "Exterior" and "Interior" in plain text.
- Q3 also labels its "Wall Corner".
- E1 and E2: stippled cab wall, door and ceiling.

*Plot:* either a plain gray rectangle or a 45° hatched rectangle with a rotated bold-italic "Wall". There is no stipple, no cavity and no wall slab. "Finished Wall", "Wall Slab" and "Existing Wall" are missing. *Fix:* draw each wall type as Schneider draws it, with its labels.

**C7. Device art size and position.** All 20. Plot's camera and mount art is about half of Schneider's size and moved away from Schneider's spot. In the pendant types (N2, O3, O4, P2) the pendant kit floats with a gap between it and the camera. See C7 notes per region. *Fix:* match the outline, size and position. Vector art is fine.

**C8. Dimension lines missing.** 18 regions (not N3, S1). Schneider dimensions: N1 4.4", N2 7.2", N4 4", N5 4", N7 4", O1 5.9", O2 5.9", O3 17.3", O4 17.3", P1 6.3", P2 14", Q1 16.8", Q2 12.4", R1 0.9" and 0.8", E1 0.8" and 2.4", E2 8.6" (diagonal), Q3 20.7", N6 4.4". N3 and S1 have none. Plot has no dimensions at all; no SVG contains one. *Fix:* add each dimension, with its tick or arrow style, at its spot.

**C9. Callout set and style.** All 20. *Schneider:* long straight leaders with large filled arrowheads, words in 6 pt, placed both left and right of the drawing. *Plot:* short leaders with small arrowheads, 5 pt words bunched in one column at the right. Words are dropped (C4, C6 and the per-region lists) and reworded: "3/4"" instead of "¾""; "Junction Box (By Others)" instead of "Single Gang Junction Box" or "Double Gang Junction Box"; "Finished Ceiling" instead of "Ceiling". *Fix:* use Schneider's words, places and arrowheads.

**C10. Key list.** All 20. *Schneider:* 8 pt Verdana, directly under the drawing, circled numbers at text height, and its own line wraps (for example P1 breaks after "Multi-Directional Fixed Dome"). *Plot:* 5 pt, set lower and indented, with tiny circles. In E1 and E2 Plot also changes the word order: "Altronix, eBridge100TM, Media Converter (IP over Travel Transceiver)" against Schneider's "Altronix Media Converter (IP over Travel Transceiver), eBridge100TM". *Fix:* match.

**C11. Wiring column.** All 20. See `n1-rj45-arrows-zoom.png`.
- *Schneider 550:*
  - The riser begins at "To PoE Network Switch", one rotated 6 pt line, then the "C-YY-ZZ" tag.
  - A heavy long-dash box with "Junction Box (By Others)" rotated at its left edge. N1, O1, N7, R1 and S1 have no box.
  - Inside it: the A1 tag, then a small jack box with an "8-pin Modular Jack" arrow from the left and an "RJ45 Connector" arrow from the right, then the "CAT6 Patch Cable" tag.
  - Below the box: a plug and a square, then an "IP Camera" box with a pigtail hook, and the caption ("Interior Fixed Dome Network Camera" and so on) under it.
- *Plot:*
  - "To PoE / Network / Switch" on three lines.
  - A thin gray dotted box at another size and spot.
  - A large box labelled "8-pin Modular Jack" (rotated text) with an inner RJ45 square, plus separate 8P8C plug icons.
  - **No "8-pin Modular Jack" or "RJ45 Connector" arrows**: no SVG has an "RJ45" callout.
  - The CAT6 tag sits outside the box.
  - The IP Camera box has an inner square and no pigtail.
  - **No camera caption.**
- *Fix:* draw 550's own column for 550 typicals.

Region-specific defects and the per-region count are in `cameras-550-regions.md`.

## Most common patterns

1. Another job's template (SE-011) is used instead of 550's: the wiring column, the view subtitle and the notes block (C3, C11).
2. Building construction is simplified to a gray bar and a hatched band. The ceiling dies into the wall, the J-hooks are dropped and the stipple is lost (C4, C5, C6).
3. Text is the wrong face and size: Arial at 5 pt where Schneider uses Verdana at 6 and 8 pt (C1, C2, C10).
4. Device art is half size and moved, and no view has its dimension (C7, C8).
5. The callout set is cut down and reworded, including the RJ45 and 8-pin arrows (C9, C11).
