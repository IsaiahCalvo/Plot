# UI and print audit, round 4

2026-10-04, on `claude/gallant-brahmagupta-12ilw6`. Round 3's Left list first, then what landed since (Show on links, the overrides marks and page-card change list, wall box changes, split view panes, Excel import and the clash dialog), then a fresh look. Sizes now go through `src/document/paper-tokens.ts` only. Out of scope, as asked: the title block's look (waits on Isaiah) and the 11x17 follow-up helper's items (sample jobs, old-job frames and scales, new-view placement, the Tags field, detail body words, desk title block line weights), recorded at the end. Every call below marked **made by Claude** is dated 2026-10-04 and Isaiah may overrule it.

## How

- **Printed set.** The Sample School (the test site's seed, `make-site-jobs.ts`) and Oak Ridge Middle School, a job built only with `plot` (two floors, MDF and IDF 2, A1, A5 and A9 doors, an ACP, cameras, access points, four schedules on Sheets, two revisions), in a throwaway jobs root under the worktree, issued with `plot job issue --paper 11x17`. Every page read with PyMuPDF 1.28 (font, size, x and baseline of each title, left edge of each table) and rendered with `pdftoppm`. Compared with `tokens.json` (`sheet.contentInset`: titles at y 24 to 29, tables 5 to 27 pt in).
- **Desk.** The built test site in Chromium at 1440 x 900: all 14 tables in the dock (a probe counts every cell and header whose words run past it), the right panel on C01 and B01 and with a camera picked, the Legend panel, the page card's change list (`overrides-look.mjs`), Show on (`where-shown-look.mjs`), the split view in two and four panes (`split-view-look.mjs`), Excel import and the clash dialog (`table-excel-look.mjs`), and B01's added view (`viewports-look.mjs`).
- **Pictures** (`round-4/`): before on top, after under it, split by a red bar. `p*` are print crops (110 dpi), `d*` desk crops.

## Fixed: round 3's Left list

| # | What was wrong (measured) | Now | Where | Picture |
|---|---|---|---|---|
| 1 | Grid columns too narrow at their set widths: Board and Power Supply showed "Power su…", "Typical Wiri…", "DPS1-1-01-P…"; 7 of 15 Access headers cut. | Each column takes its header or longest value when the table opens, as Excel's AutoFit does, 56 px at least and 260 px at most, measured in the grid's own face (tracking, tabular figures, medium Tag column), with room for the pick arrow and the sort arrow. No header is cut on any table; the only cut cells are past 260 px (long Notes, terminations), which end in an ellipsis. **Made by Claude.** | `sheet/grid-fit.ts`, `sheet/schedule-grid.ts` | `d01-grid-autofit.png` |
| 3 | Two schedule left edges: G01 and H01 at x 72 pt on 11x17, the rest at 67.2. | One inset, `CONTENT_LEFT_PT` (13.2 pt in from the frame, 0.4 sheet inch) for the Legend, Drawing List, set schedules, G01 and H01. Schneider's Legend columns start at 67.4. **Made by Claude.** | `paper-tokens.ts`, `schedule-title.ts`, `gear-model/enclosure-schedule.ts`, `panel-layout/pages.ts`, `set-schedules/layout.ts`, `front-layout*.ts` | `p04-h01-left-edge.png`, `p05-g01-left-edge.png` |
| 4 | Five title heights. Baselines on 11x17: schedules 32.2, wall layouts 40.0, details and H02 42.5, Legend headings 47.8, Drawing List 50.7. | One title band, `titleBaselineIn(size)`: every page's first titles have their tops 6 pt under the frame (Schneider's title y 24), so the baseline sits the title's size lower: schedules and Drawing List 32.2, wall layouts 32.0, details, H02 and Legend 34.0. The Legend and Drawing List move up with their headings (more room for rows); detail and wall drawings stay where they were. **Made by Claude.** | `paper-tokens.ts`, `detail-layout.ts`, `wall-fields/layout.ts`, `panel-layout/pages.ts`, `front-layout-legend.ts`, `front-layout-list.ts` | `p01-drawing-list-band.png`, `p02-legend-band.png`, `p03-detail-band.png` |
| 5 | `viewports-look.mjs` reported SW-1-01 unmoved after its drag, moved after Redo. | The script's fault, not the app's: its fixed box (28.6, 16.6 to 32.2, 19.0) missed SW-1-01 (27.28, 16.26) after the 11x17 change, so it dragged the main view's mark, which sat off screen (y -33). The script now boxes SW-1-01 where the seed puts it and drags the mark inside the view: drag moves it (27.03, 16.45), Undo and Redo work, reload keeps it. | `scripts/viewports-look.mjs` | |
| 6 | "in" and "pt" in the right panel's number fields end 2 px apart. | Checked, no change. Both units are right-aligned and end at x 1426; their left edges differ (1416, 1414) only because "pt" is wider than "in". | | |
| 8 | Remaining sizes. | Legend headings 9.96 and body 8.04, Drawing List 8.25 (token 8.24): at the tokens. Wall layout titles now read `WALL.title` (8.04) from `paper-tokens.ts`, not a bare number. One-floor riser band: no change (see Checked). Detail body: the helper's. | `paper-tokens.ts`, `wall-fields/layout.ts` | |

Round 3's item 7 (Pending RFI Log has no data) stays open; item 2 (a new view over the Notes frame) was the 11x17 helper's and merged as this round closed.

## Fixed: the fresh audit

| # | What was wrong | Now | Where | Picture |
|---|---|---|---|---|
| 9 | A Block whose words are its code read twice: "Verkada CD53 (Verkada CD53)" in the right panel's Block pick, the Type column, the Device card and the Typical's Block chips. | Once: "Verkada CD53". "Card reader (CR)" keeps its code. One helper, `blockLabel`. | `sheet/stencil.ts` and its five callers | `d02-pick-labels.png` |
| 10 | Right panel picks cut words mid-letter at the arrow ("Same as the Block: N", "Verkada CD53 (Verka"). | Every pick ends in an ellipsis before its arrow, as the text fields do. | `styles/panels.css` (`.pp-select select`) | `d02-pick-labels.png` |
| 11 | Legend panel rows: "DC Door Contact (Door Position Switch)" ran past the panel's right edge with no count; "14 placed" read "14 pla…". | The name ends in an ellipsis; the count keeps its words. | `styles/panels.css` (`.fp-row`) | `d03-legend-rows.png` |

## Checked, no change needed

- **Show on** (slice 3): B01's card lists 8 places for CR-1-01 on the panel's label and value columns; every link opens its page with the item outlined (C01 group, G02 box, H02 port, I01 row, L01 column), a click on the outline picks the Device, and the card's Plan link comes back. No console errors.
- **Overrides** (slice 8): the C01 and A02 page cards list "Moved label: …" and "Hid Legend row: …" with Reset, one row each, the words ending in an ellipsis before Reset; the Legend panel's dot and "Use Plot's value" line up with the rows. Reset and Undo behave.
- **Excel import and the clash dialog** (slice 6): Import shows on the tables with white cells and not on BOM, Enclosure or Board; the dialog's rows read Plot and Excel on one label column, buttons one height. See Left item 5 for its words.
- **Split view**: panes, gutters and pickers work; a pick paints in every pane under 100 ms; reload keeps four panes. See Left items 1 and 6.
- **Whole set view** (merged at the end of this round, `whole-set-look.mjs`, all steps pass): pages in one column and in the grid, names above each page in 12 px muted words, the current page's in blue, a name that has no room above (the grid's top row against the window) as a chip on the page's corner, by design. In the grid shot O02 and T01 were still white at 6 %: they paint as they come into view. Worth a second look once Isaiah tries it (Left item 10).
- **Titles and left edges** on Oak Ridge (21 pages): every first title on the band (32.0 to 34.0 pt baselines), every schedule at x 67.2.
- **One-floor riser band**: 251 pt (floor line at y 269 on 11x17). Schneider's C01 bands are 126 pt on a six-floor Sheet; 550 Madison's tallest is 252 pt, which `BAND_MAX_U` follows. A one-floor riser keeps the taller band. **Made by Claude.**

## Left, ranked by how much they cost the look

1. **Split view: the desk pane's draw dock overflows a half or quarter pane.** At 563 px the dock (668 px) runs past the pane with a scrollbar under it, its right tools cut; the page tabs cut mid-tab ("CO") before +. Recommend: under about 700 px, fold the dock's groups into their flyouts (one icon per group), as Rayon does in a narrow window, and fade the tab strip's edges.
2. **A new view landed over B01's Notes frame** (round 3 item 2). The 11x17 helper's fix (a new view lands in clear paper, off the plan notes) merged as this round closed; this round's walk ran before it. Look again next round.
3. **Detail and wall drawings start where they did,** so the gap from the title to the drawing grew by 9 pt (details) and 8 pt (walls) now the titles sit on the band. Recommend: start the drawing under the band (`drawingTopOf` from `titleBaselineIn`), which also grows the detail scale toward Schneider's 5.04 pt body. Belongs with the helper's detail body words.
4. **Panel layout pages (H02 on)** start their intro line, Components and Notes at 72 pt (`MARGIN`, 18 pt in), not the 67.2 left edge. Recommend `SCHEDULE_LEFT_IN11` for the left column's words, once the helper is done moving panel pages.
5. **Clash dialog words:** the rows say Plot and Excel, the buttons "Keep mine" and "Take Excel". Recommend "Keep Plot's" and "Take Excel's" (and `--keep plot|excel` beside `mine`), so the buttons name what the rows name.
6. **Split view headers:** view panes carry a 36 px header (name, pencil, X); the desk pane carries the page tabs instead, and papers side by side sit at different heights (top 236 and 291 px). Recommend one header row for every pane, the desk pane's holding its tabs.
7. **Show on's Table row** ("Door Schedule") has no link or table button, where Cable and Access rows have the table button. Recommend the same button.
8. **Pending RFI Log has no data** (round 3 item 7). A small RFI list in the Title block panel could fill it.
9. **For the 11x17 helper:** detail body (3.95 pt on L01 against 5.04); `PT` in `panel-layout/draw-kit.ts` and `BODY_PT` in `gear-model/enclosure-schedule.ts` are bare numbers (9.96, 8.24, 6.96, 8.04, 8.26) that should read `TYPE`; the Tags field; old-job frames; desk title block line weights.
10. **Whole set grid: pages that come into view at a small zoom stay white for a moment** (O02 and T01 in the 6 % grid shot). Recommend painting a cheap thumbnail first, as Figma does, so the grid never shows a blank page.

## Rulings

Recorded in `docs/spec/v2/typicals-decisions.md` under "UI audit 4 (2026-10-04)".

## Tests

`test/audit-ui-4.test.ts`, one test per fix: the title band (schedules, H02, details, wall layouts, Legend, Drawing List), the one left edge (set schedules, front Sheets, G01, H01), the grid's AutoFit widths, the Block label, the pick ellipsis and the Legend rows. `test/audit-ui-1.test.ts`, `audit-ui-2.test.ts` and `audit-ui-3.test.ts` follow the new left edge and band.
