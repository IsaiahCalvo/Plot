# UI and print audit, round 6

2026-10-06, on `claude/gallant-brahmagupta-12ilw6`. Round 5's Left list first, then the newest landings, then a fresh look at the whole printed set and the desk. Calls marked **made by Claude** are dated 2026-10-06, and Isaiah may overrule them (`docs/spec/v2/typicals-decisions.md`, "UI audit 6").

## How

- **Printed set.** The Sample School seed, copied to a throwaway jobs root in the worktree (`.jobs-audit6/`, not committed), issued with `plot job issue --paper 11x17`. Every page was rendered with PyMuPDF and compared with the Schneider guide and `tokens.json`.
- **Desk.** The built test site in Chromium at 1440 x 900 and at 390 wide. Scripts: `audit-ui-6-look.mjs` (new: the strip, Views, split, whole set, RFIs, edit-mode tab), `audit-ui-6-walls.mjs` (new: draws three walls, sets Solid, Hatch and None, then writes the job out for the PDF), `legend-notes-look.mjs`, `selection-bar-everywhere-look.mjs`. All pass except the split-dock check, which belongs to the views-polish helper. No console errors.
- **Pictures** (`round-6/`): `d*` are desk shots and `p*` are print crops.

## Round 5's Left list

| # | Round 5 said | Now | Where | Picture |
|---|---|---|---|---|
| 1 | Split view: the draw dock runs past a half pane, and the tabs are cut. | **Still open** (views-polish helper; only its "one press" part has landed). The dock spans x -8 to 660 against a pane that ends at 608. | | `d04-split.png` |
| 2 | Whole set grid: eight pages white at 6 %. | **Checked, fixed.** All 23 pages are drawn in the grid shot 2.5 s after it opens. | | `d05-whole-set-grid.png` |
| 3 | Bottom strip cuts the scale word at 1440. | **Fixed.** The Views button moved to the end of the Sheet tab card, after a thin rule, and its menu now drops below it. The strip's end padding went from 8 px to 4 px. "3/64" = 1'-0"" shows whole (cut 0 px). **Made by Claude.** | `shell/split-button.ts`, `title-bar.ts`, `zoom-control.ts`, `split-view.ts` (menu side), `chrome.css` | `d02-bottom-strip.png`, `d03-views-menu.png` |
| 4 | Whole set: page names read as captions of the page above. | **Fixed.** A name hugs its own page (0 px) and keeps 12 to 14 px clear of the page above, in both column and grid. With less room, the name becomes a chip on its own page. Rows are further apart: 2.2 in in a column, 5.8 in in the grid. **Made by Claude.** | `whole-set-layout.ts`, `set-page.ts`, `whole-set.css` | `d05-whole-set-column.png`, `d05-whole-set-grid.png` |
| 5 | Split view: the desk pane has tabs while other panes have a header row; papers sit at different heights. | **Still open** (views-polish helper). | | `d04-split.png` |
| 6 | Pending RFIs: the "what it asks" field is narrow. | **Fixed.** It is now a full-width text box that grows a line at a time (28 to 58 px tall for a two-line RFI, 235 px wide). Enter still adds the RFI. A typed line break prints as a space. **Made by Claude.** | `front-rfi-panel.ts`, `selection-panel.ts` (`ppKit.area`, the commit), `panels.css` | `d06-rfi-growing.png` |
| 7 | The one-floor riser prints small at the top of C01. | **Checked, keep.** The floor line now runs full width and the band starts at the top. Schneider stacks floors from the top at 126 pt each and leaves the rest of the sheet empty. **Made by Claude**; Isaiah can judge it on a real one-floor job. | | (print p06) |

## The newest landings

| What | Verdict | Picture |
|---|---|---|
| Slim edit-mode tab on the dock | **Good.** A 27 px tab reading "Viewport · Done" sits on the dock's top edge. It is quieter than Rayon's "Editing View" bar, as Isaiah asked. | `d07-edit-mode-tab.png` |
| Wall Fill on the desk | **Good.** You draw a wall with W then Enter, as the tip says. Solid is gray, Hatch is 45° lines, None is hollow, and the job keeps each wall's own Fill. | `d08-wall-fills-desk.png` |
| Wall Fill in the PDF | **Good, with one small gap.** All three print. Solid prints gray with no darker edge, while the desk draws one (Left 4). | `p01-wall-fills-pdf.png` |
| Slice 11: panel port picks on H02 | **Good.** A pick lights the Board table rows and the board in the enclosure. The selection bar shows "2 Devices". | (selection-bar look, H2) |
| Slice 15: Legend rows, Cable Types table, live note refs | **Good.** Reword, clear and move all work. Bad codes are refused in plain words. The Cable Types table opens with 38 rows. B01 note 3 prints "See C01". A02 prints the Cable Types table with underlined headings, as Schneider does. | (legend look) |
| Slice 16: the selection bar on tables, the riser and wall boxes | **Good.** It works on every page and in split panes, and one Ctrl+Z undoes it. One fix to the words is below. Left 3 covers where it sits. | (selection-bar look) |

## Fixed: the fresh look

| What was wrong | Now | Where | Picture |
|---|---|---|---|
| H02: on a short supply box, the balloon sat on the words ("PD8UL" under balloon 8). | The balloon goes under the last line, and the inner box grows to hold it, short of the battery space. **Made by Claude.** | `panel-layout/draw-verkada.ts`, `draw-kit.ts` (`boxWords` returns where its words end) | `p02-h02-supply-balloons.png` |
| A riser pick's tip said "To duplicate, pick them on the plan. 7 more are on B02. Pick them there." | It now says "…7 more are on B02." The second "pick" is gone when the first is already there. | `sheet/selection-bar-html.ts` | |

## Dead controls

None found. "W" on its own does nothing, but the tip reads "W ↵" (type W, then Enter), which is the AutoCAD way and works.

## Left, ranked by how much they cost the look

1. **Split view: dock and tabs** (round 5, item 1). Views-polish helper. The dock should fold to fit a half pane.
2. **Split view: headers and paper heights** (round 5, item 5). Views-polish helper.
3. **The selection bar covers the page title** when the pick is near the top of a page. Example: H02, where the pick is in the Board table under the title. Recommend putting the bar under the pick when the space above holds page text, or above the page's frame.
4. **A Solid wall prints with no darker edge**, though the desk draws one. Recommend stroking a Solid wall's faces at the wall weight in `print-walls.ts`, as None and Hatch already do.
5. **Whole set grid: the last row runs under the dock** at the fitted zoom. Recommend fitting with the dock's height kept clear (views-polish helper).
6. **L01: a two-line detail title** ("Door Type A3 … REX Motion Sensor") pushes that column's drawing below its neighbours. Recommend all three columns start their drawings under the tallest title.

## Tests and checks

`test/audit-ui-6.test.ts` covers the Views button in the tab card, the menu side, whole-set name room, the growing RFI field and the supply balloon. `test/split-view.test.ts` and `test/selection-bar-everywhere.test.ts` follow the moved button and the shorter tip. At 390 wide there is no sideways scroll (`d09-phone-390.png`).
