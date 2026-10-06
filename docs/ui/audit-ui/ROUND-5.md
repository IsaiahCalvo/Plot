# UI and print audit, round 5

2026-10-06, on `claude/gallant-brahmagupta-12ilw6`. Round 4's Left list first, then a fresh look at the whole printed set and the desk. Calls marked **made by Claude** are dated 2026-10-06 and Isaiah may overrule them (`docs/spec/v2/typicals-decisions.md`, "UI audit 5").

## How

- **Printed set.** The Sample School (the test site's seed), copied to a throwaway jobs root under the worktree, given one RFI with `plot front rfi`, issued with `plot job issue --paper 11x17`. Every page read with PyMuPDF (font, size, x and baseline of each title, top of each drawing) and rendered. Compared with `tokens.json`.
- **Desk.** The built test site in Chromium at 1440 x 900, and at 390 wide: `audit-ui-5-look.mjs` (new: Show on's Table row, the Pending RFIs), `where-shown-look.mjs`, `table-excel-look.mjs`, `viewports-look.mjs`, `split-view-look.mjs`, `whole-set-look.mjs`. All pass, no console errors.
- **Pictures** (`round-5/`): `p*` are print crops (110 dpi), `d*` desk shots.

## Round 4's Left list

| # | Round 4 said | Now | Where | Picture |
|---|---|---|---|---|
| 1 | Split view: the draw dock overflows a half pane; tabs cut. | **Still open.** The views-polish helper owns it and had not landed when this round closed. At 1440 in two panes the dock still runs past the left pane and the tabs end at "CO". | | `d04-split-still-open.png` |
| 2 | A new view landed over B01's Notes frame. | **Checked, fixed** by the 11x17 helper: Add a view lands at the top left, clear of the Notes frame. | | `d06-new-view-off-notes.png` |
| 3 | Detail and wall drawings did not move up with their titles (gap grew 8 to 9 pt). | **Fixed.** The drawing starts 0.25 in under the last title line. Measured on 11x17: details 8.0 to 9.2 pt under the title's baseline, wall layouts 9.4 to 9.6 pt (was about 17). Details gain the room. **Made by Claude.** | `detail-layout.ts` (`drawingTopOf`), `wall-fields/layout.ts` (`drawingTop`) | `p01`, `p02` |
| 4 | Panel pages start intro, Components and Notes at 72 pt. | **Fixed.** The left column (intro, views, Components, Notes) starts at x 67.2, `CONTENT_LEFT_PT`. **Made by Claude.** | `panel-layout/pages.ts` | `p03-h02-left-edge.png` |
| 5 | Clash buttons "Keep mine" and "Take Excel"; rows say Plot and Excel. | **Fixed.** "Keep Plot" and "Keep Excel" (and "… for all"); errors say "Pick which one to keep"; the status line "Pick Plot or Excel for each cell"; the CLI takes `--keep plot` (old `mine` still works). **Made by Claude.** | `sheet/schedule-ui.ts`, `main.ts`, `agent/commands-patching.ts`, `agent/commands-schedule-excel.ts`, three error strings | `d03-clash-words.png` |
| 6 | Split view: desk pane has tabs, others a header; papers at different heights. | **Still open**, views-polish helper's. Papers still sit at 236 and 291 px. | | `d04-split-still-open.png` |
| 7 | Show on: the Table row has no table button. | **Fixed.** Every row that is a table has the button; the Table row's opens its grid. | `shell/show-on.ts` | `d01-show-on-table.png` |
| 8 | Pending RFI Log has nothing to fill it. | **Fixed.** A "Pending RFIs" section on the Drawing List's right panel (GC no., SE no., what it asks; Enter adds; X removes; Undo works), `plot front rfi` (`--edit 1`, `--delete 1`), and `front show` lists them. The log prints them, then blank rows. **Made by Claude.** | `front-matter.ts`, `front-data.ts`, `front-layout-list.ts`, `shell/front-rfi-panel.ts`, `agent/commands-front.ts` | `d02`, `p04` |
| 9 | Panel and G01 sizes are typed-in numbers. | **Fixed.** `PT` in `draw-kit.ts` reads `TYPE` and a new `PANEL` token group; G01 reads `ENCLOSURE_SCHEDULE_PT` (8.26, `pages.schedules.enclosure`); the detail `TEXT` sizes read `TYPE` too. A test checks them against `tokens.json`. | `paper-tokens.ts`, `panel-layout/draw-kit.ts`, `gear-model/enclosure-schedule.ts`, `typical-gen/geometry.ts` | |
| 10 | Whole set grid: pages flash white. | **Still open**, views-polish helper's. At 6 % eight pages (K01 to T01 and the last row) were still white in the shot. | | `d05-whole-set-blank-pages.png` |

## Fixed: the fresh look

| What was wrong | Now | Where | Picture |
|---|---|---|---|
| Revision Log: the job number wrapped mid-word, "SAMPLE-0" over "1", on A03 and the desk. | The Project Number column widens to fit the job number, taken from Revision Description. **Made by Claude.** | `front-layout-list.ts` | `p04-pending-rfi-log.png` |

## Checked, no change needed

- **Titles and left edges** on the Sample School: schedules at x 67.2 with baselines 32.2; wall titles 32.0; detail titles 34.0; H02 at 67.2.
- **Show on** walk (`where-shown-look.mjs`): all links, outlines and picks pass.
- **Excel import and clash** (`table-excel-look.mjs`): all pass with the new words.
- **390 wide**: no sideways scroll, no console errors (`d07-phone-390.png`).

## Left, ranked by how much they cost the look

1. **Split view dock and tabs** (round 4 item 1), views-polish helper. Under about 700 px fold each dock group to one flyout icon, as Rayon does in a narrow window, and fade the tab strip's edges.
2. **Whole set grid shows white pages at small zoom** (round 4 item 10), views-polish helper. Paint a cheap thumbnail first, as Figma does.
3. **The bottom strip cuts the scale word at 1440**: "3/64"…" and "No s…" in a 263 px strip. The word needs 76 px and gets 49 since the split button joined the strip. Recommend moving the split button up beside the page tabs (Rayon keeps view controls there), or dropping the zoom percent into the menu when the strip is short.
4. **Whole set grid names read as captions of the page above**: a row's names sit 4 px under the row above and 10 px over their own page. Recommend 4 px over their own page and a wider gap between rows.
5. **Split view headers and paper heights** (round 4 item 6), views-polish helper.
6. **Pending RFIs field**: the "what it asks" field is about 150 px wide in the panel, so a long RFI shows its tail while you type. Recommend a growing text field (`ppKit` area) once slice 15 settles the front panel.
7. **One-floor riser** still prints small at the top of C01 with a page of white under it (ruled in round 4: keeps its 251 pt band). Worth Isaiah's eye on a real one-floor job.

## Tests

`test/audit-ui-5.test.ts`: drawing tops under the titles, the panel page's left edge, sizes from the tokens, the clash words, the RFI rows (model, print, `plot front rfi`), the job number on one line. `test/audit-ui-4.test.ts` and `test/audit-6-left.test.ts` follow the new wall top and `--keep plot`.
