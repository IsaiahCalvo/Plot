# UI and print audit, round 3

2026-10-04, on `claude/gallant-brahmagupta-12ilw6`. Round 2's Left list first, then a fresh look at the printed set and the desk. Out of scope, as asked: absolute sizes and line weights (the 11x17 sizing helper owns them, listed at the end), and the title block's look (waits on Isaiah). Every call below marked **made by Claude** is dated 2026-10-04 and Isaiah may overrule it.

## How

- **Printed set.** The Sample School (the test site's seed) and Maple Street Elementary, a job built only with `plot` (`data/audit3/build.sh`, gitignored: two floors, MDF and IDF 2, A1, A5 and A9 doors, an ACP, cameras, four schedule kinds, two revisions, a system diagram), both in a throwaway jobs root under the worktree, issued with `plot job issue` on Arch D. Every page read with PyMuPDF 1.28 (font, size and baseline of every span) and rendered at 9 to 110 dpi. Compared with `docs/design/schneider-guide/` and `tokens.json`.
- **Desk.** The built test site in Chromium at 1440 x 900: the Sheets and Typicals panes, the right panel on C01, H01, L01 and G01, the docked schedule (slice 4) with all 14 tables (slice 5's one grid), the page card (slice 2), and B01's Add a view (multiple viewports). A probe lists each region's text runs by size and family, words cut without an ellipsis, and left edges that differ by a few pixels.
- **Pictures** (`round-3/`): `p*` are print crops, before on top, after under it, split by a red bar; `d*` are desk crops, before left (or top), after right (or under).

## Fixed: round 2's Left list

| # | What was wrong (measured) | Now | Where | Picture |
|---|---|---|---|---|
| 1 | Three faces on one page. Every word Plot draws printed in Helvetica, a standard face the PDF does not carry (each reader swaps in its own), next to embedded Liberation Sans and Carlito. Maple Street L01: Helvetica 39 spans, Liberation Sans 64, Carlito 344. | F1, F2, F5, the narrow face and the halo faces print in embedded Liberation Sans, Arial's metric twin, the guide's face for drawings. Its widths equal Helvetica's for every ASCII letter (checked), so no word moves. Every page now reads Liberation Sans only, plus Carlito where a Schneider drawing uses Calibri (detail bodies, as SE-011 p81). The only Helvetica left is inside an architect's floor plan PDF. **Made by Claude.** | `pdf-write.ts`, `pdf-paper-fonts.ts` | (renders look the same; the change is which face the file carries) |
| 2 | Typicals panel names cut at about 75 px ("Card Read…"): the facts took a third column. | Name over facts in a two-line row (40 px). The name gets the pane's width: "Card Reader Door, Electrified …". **Made by Claude.** | `styles/typicals.css` | `d01-typicals-two-lines.png` |
| 3 | Sheets panel titles right-aligned, a ragged column. | Left-aligned after the number, as Rayon's rows. | `styles/panels.css` (`.sl-title`) | `d02-sheets-left.png` |
| 5 | The Scale hint said "A plan with no scale prints NTS" on every Sheet. | The hint names what this Sheet prints: NTS on a Section B plan; "This page has no scale, so it prints None." on a page Plot draws; None on any other Sheet. With nothing to calibrate, Scale reads as plain words like Paper, not a half-box field. | `sheet.ts` (`scaleHint`), `shell/selection-panel.ts` | `d04-scale-plain.png` |
| 7 | L01 (Maple Street) printed three body sizes, 11.3, 10.6 and 9.1 pt. Fidelity round 5's shared scale gave up when the tall A9 set the smallest scale, and left each column at its own. | When the tall detail sets the scale, every column prints at it (9.1 pt on all three; 8.6 pt after the 11x17 helper's change), as the ruling of 2026-10-04 ("one scale a detail Sheet") asks. | `detail-layout.ts` (`detailColumns`) | `p02-l01-one-scale.png` |
| 8 | A long Drawing List's tables widen to its longest title (up to 7.4 in), so a set holds fewer tables across. | When the list does not fit, and its titles wrap anyway, the Description column narrows (5 in at least) to fit one more table across, if that places more of the list. A list that fits keeps its natural width. A title that fits on one line keeps it (narrowing would double the rows and hold fewer). **Made by Claude.** | `front-layout-list.ts` (`planList`) | |
| 9 | Revision Log headers were Rev, Date, Description, Reflects Changes Up To; SE-011 prints Revision Number, Revision Date, Project Number, Project Description, Revision Description. No Pending RFI Log. | SE-011's headers (Revision Number, Revision Date, Project Number, Revision Description) plus Reflects Changes Up To, which the ruling of 2026-10-02 keeps. Project Number prints the job number. Project Description is left out: it repeats the project on every row. Under it, a Pending RFI Log with SE-011's columns (GC RFI Number, SE RFI Number, RFI Description) and three blank rows to write in; Plot keeps no RFIs. **Made by Claude.** | `front-layout-list.ts`, `front-data.ts` | `p01-revision-and-rfi-log.png` |
| 10 | Cable Schedule: Cable Tag, From and To left; Cable, Location and Termination Location centered. | Names and codes centered (Cable Tag, Cable, From, To, Location, Termination Location, Length, Typical, Sheet), descriptions left (Cable Type, Terminations, Pathway), the guide's schedule rule (`schedule-enclosure.md`, alignment). | `set-schedules/cable.ts` | |
| 11 | Slices 2, 4 and 5 and B01's views, at 1440 x 900. | See the fresh audit below (fixes 12 to 14); slice 3 (Show on) had not landed. | | |

Not done: item 4 (one-floor riser band height) and item 6 belong to the 11x17 sizing helper.

## Fixed: the fresh audit

| # | What was wrong | Now | Where | Picture |
|---|---|---|---|---|
| 12 | Docked grid: Type pick cells ran their words under the arrow ("Verkada CD53 (Verka" with the arrow on the a). The Board and Power Supply table cut words mid-letter ("Power suppl", "Altronix AL600ULXE", "Typical Wiring Det"). | Pick cells stop 26 px short of the arrow; every cell and header ends in an ellipsis, headers clear of the sort arrow. | `styles/panels.css` (`.sc-grid`) | `d03-dock-pick-cells.png`, `d05-grid-ellipsis.png` |
| 13 | B01 Add a view: the card's Name box stood 2 px taller than the Closet, Scale and Turn picks, so its label sat 4 px higher. | All four boxes 28 px (border inside), labels on one line. | `styles/enlarged-plans.css` | `d06-view-card-fields.png` |
| 14 | H02's drawing title sat higher than the detail Sheets' titles at the same size: 0.78 in against 0.96 before the 11x17 helper landed, 1.03 in against 1.29 after it (Arch D page). | H02's title on the detail titles' baseline, 1.29 in (`PANEL_TITLE_BASELINE_IN`, 0.34 in on the 11x17 layout). Remeasured after merging the 11x17 helper's work. | `panel-layout/pages.ts` | `p03-h02-title-baseline.png` |

## Checked, no change needed

- **Faces on the desk.** Every region probed (dock, right panel on C01, H01, L01, G01, left panes) reads 12 px Geist at 400, 500 or 600. No word cut without an ellipsis in the right panel.
- **Page card** (slice 2) on C01, H01, L01, G01: rows on the panel's label and value columns; the link row ends in a chevron at the panel's edge.
- **Docked schedule** (slice 4): sits under the canvas, spans it (Patching opens wide by design), header buttons share one height, the hint wraps inside the band.
- **One grid** (slice 5): all 14 tables open; every body cell left with 8 px padding, headers left.
- **Detail titles** still break together on L01 (round 2, fix 12).
- **Schedule titles** on G01, G04, G05, H01, I01, K01, N01: one baseline (0.98 in on Arch D after the 11x17 helper's change), but see Left item 3 for x.

## Left, ranked by how much they cost the look

1. **Grid columns are too narrow for their words.** With the ellipsis, Board and Power Supply still shows "Enclosure …", "Power su…", "Typical Wiri…", "DPS1-1-01-P…". Recommend: size each column to its longest value (up to a cap) when the table opens, as Excel's AutoFit does. Belongs with slice 5 or 12.
2. **A new view lands over B01's Notes frame** (top right of the plan, where the general notes sit), hiding the notes until moved. Recommend: place a new view in the largest clear corner, away from the Notes frame and the north arrow.
3. **Two schedule left edges since the 11x17 change:** G01 and H01 start their titles and tables at x 1.64 in (Arch D page); G04, G05, I01, K01 and N01 at 1.49 in. H01 takes `MARGIN` 0.25 in `panel-layout/pages.ts` and G01 its own `x0` in `gear-model/enclosure-schedule.ts`; the set schedules take `set-schedules/layout.ts`. Recommend one left inset constant in `paper-tokens.ts` for all three. Left for the 11x17 helper, which was still moving these when this round merged.
4. **Front page titles sit lower than schedule titles:** Legend headings at 1.45 in, Drawing List at 1.54 in, schedules at 0.98 in (Arch D page, after the 11x17 change). Wall layout titles (17.5 pt) sit at 1.21 in beside detail titles (21.7 pt) at 1.29. They are different type sizes, so this waits for the sizing helper to set those sizes, then one baseline.
5. **The viewports walk** (`scripts/viewports-look.mjs`) reports SW-1-01 unmoved after its drag inside the view, then moved after Redo. It may be the script's timing; worth one look by the views slice.
6. **Units in the right panel's number fields** ("in" on Symbols, "pt" on Tags) end 2 px apart (x 1416 and 1414).
7. **Pending RFI Log has no data behind it.** It prints blank rows to write in. If Isaiah wants RFIs typed, a small RFI list in the Title block panel could fill it.
8. **For the 11x17 sizing helper:** the one-floor riser band (252 u against Schneider's 126 u, `BAND_MAX_U`); wall-layout weights (plywood 0.25, enclosures and trough 0.72, conduit 0.5 pt, in `wall-fields/draw-wall.ts`); `SCHEDULE_TITLE_PT` in `src/document/schedule-title.ts` (Schneider: body size, bold); the front page heading sizes (Legend 21 pt, Drawing List 18 pt) so item 4 can share a baseline; the schedule left inset (item 3); the detail body (8.6 pt on Arch D after the merge) now that L01 shares one scale; round 1's size items.

## Tests

`test/audit-ui-3.test.ts`, one test per fix: the embedded Liberation Sans faces, the Typicals two-line row, the Sheets titles left, the Scale hint, the Revision Log headers and the Pending RFI Log, the cable schedule alignment, L01's one scale, the long Drawing List, H02's title baseline, and the grid, view card and Scale field rules. `test/audit-ui-2.test.ts` and `test/pdf-write.test.ts` follow the new rules (Typicals grid, embedded faces).
