# UI and print audit, round 9

2026-10-06, on `claude/gallant-brahmagupta-12ilw6`. Round 8's Left list first, then the newest landings, then a fresh look at the whole printed set and the desk. Calls marked **made by Claude** are dated 2026-10-06, and Isaiah may overrule them (`docs/spec/v2/typicals-decisions.md`, "UI audit 9").

## How

- **Printed set.** The Sample School with a 300-row custom table added by `plot table add`, in a throwaway jobs root in the worktree (deleted after), issued with `plot job issue --paper 11x17`: 28 pages, rendered with PyMuPDF and compared with the Schneider guide.
- **Desk.** The built test site in Chromium at 1440 x 900 and 390 wide. Scripts: `audit-ui-9-look.mjs` (new: the page tabs, the whole set's names, a picked view's title, the mode strip, search, the Style panel's Fill rows, the Equipment Stencil), and `audit-ui-8-look.mjs` again for the split view, closet card and whole set fit. No console errors.
- **Pictures** (`round-9/`): `d*` are desk shots, `p*` are print shots.

## Round 8's Left list

| # | Round 8 said | Now | Where | Picture |
|---|---|---|---|---|
| 1 | Custom table pages read "Owner Equipment (2 of 5)"; every other run reads "Cable Schedule 1 of 2". | **Fixed.** The Drawing List and title blocks read "Owner Equipment 1 of 5" … "5 of 5". The table's own Sheet is page 1; a table that fits one page keeps its plain name; a renamed table renames the whole run; a title he typed stays. Supersedes slice 17's ruling. **Made by Claude.** | `document/tables/custom-pages.ts` (`pageTitle`, `isPlotRunTitle`, `refreshOwner`), `tables/custom-actions.ts` | `p01-a03-drawing-list.png`, `p02-g08-owner-equipment-2-of-5.png` |
| 2 | The whole set's first row wears its names as chips on the pages. | **Fixed.** The first row has nothing above it, so it gets the same room as every row; all 23 names sit above their pages at 5 %. **Made by Claude.** | `shell/whole-set-layout.ts` | `d01-whole-set-grid.png` |
| 3 | A picked view's title and number bubble touch the frame's bottom handles on B01. | **Fixed.** While picked, the title, bubble and card drop to keep 12 screen px clear of the outline and handles (at 31 %: handles end at 315, title starts at 321). Unpicked and on paper, nothing moves. **Made by Claude.** | `styles/enlarged-plans.css` | `d02-view-picked.png`, `d03-view-title-close.png` |
| 4 | The Equipment Stencil draws 1U rack gear as a bare line. | **Fixed.** Rack gear tiles show a front panel with two mounting ears and a row of ports, 9 px tall for 1U and taller for more U. **Made by Claude.** | `sheet/hand-gear-stencil.ts` (`rackGearFigure`), `styles/hand-gear.css` | `d11-stencil-rack-gear.png` |
| 5 | G05 holds five Cable Schedule rows. | **Note only**, as before. Schneider splits long schedules the same way. | | `p00-set-contact.png` |

## The newest landings

| What | Verdict | Picture |
|---|---|---|
| Mode strip under the page tabs (replaces the blue side bar and the Viewport pill) | **Good, after one fix.** Viewport and Title block drop a strip from the tab card with a blue name, one line and a blue Done; Done leaves in one click; no pill is left. The strip's grid made the tab card as wide as all its tabs, so at 1440 the tabs ran under the right panel and **+, the Sheet list and the Views button could not be clicked** (Views' right edge at 1402 px, the panel starts at 1176). Fixed: the card is its own width again (Views at 965). The control sweep found and fixed it at the same time in `edit-mode.css`; this round's copy of the rule was dropped on merge. | `d00-page-tabs.png`, `d04-mode-strip-viewport.png`, `d12-mode-title-block.png` |
| Dock search strip (divider, grow, hint as placeholder) | **Good.** The field reads "Type an action: line, issue, trim, fit"; Esc closes it. One trap is left (below): Space runs the top match. | `d05-search-empty.png`, `d06-search-query.png`, `d14-search-space-runs-top-hit.png` |
| Fill and Outline rows, hatches, color picker | **Good.** A picked rectangle shows Fill as a swatch and a list of None, Solid and 20 hatches with previews; picking Steel hatches the box; the swatch opens the picker with presets and a hex field. Two small things are left (below). The Outline row's weight and dash were cut ("0.0…", "So…") on the first look; the Fill helper's next landing puts them on rows of their own, and they now read whole (`d10-color-picker.png`). | `d07-fill-rows.png`, `d08-fill-list.png`, `d09-fill-hatch.png`, `d10-color-picker.png` |
| Slice 18: hand wall and panel layouts | **Good**; checked in round 8. The rack gear tiles are fixed above. | `d11-stencil-rack-gear.png` |

## Fixed: the fresh look

| What was wrong | Now | Where |
|---|---|---|
| Dead controls: at 1440 the page tabs' +, Sheet list and Views button sat under the right panel. | They sit at the card's end, clear of the panel. Fixed the same way by the control sweep; the look keeps a check on it. | `styles/edit-mode.css` (`.sheet-tabs` grid column) |
| In Viewport mode the page card still said "Double-click the plan to work in it." | The line hides while he is in the plan; the strip says how to leave. | `styles/page-card.css` |

## Dead controls

One, fixed: the Views button, + and the Sheet list at 1440 (above). The split pane's pencil and cross, Done on the mode strip and the Fill list were checked and work.

## Left, ranked by how much they cost

1. **Space in the search field runs the top match.** Typing "move plan" runs whatever "move" finds first (the Move tool), then "plan" opens a new search, so two-word actions ("add a view", "cable schedule") cannot be typed. The code says Space runs it, as in AutoCAD. Let Space run only when the words match one action's short name exactly, else type a space. (Search helper's file, `shell/command-line.ts`.)
2. **Move plan cannot be found in search.** It is only in the plan's right-click menu; searching "move plan" lists Add a view first. (`shell/command-registry.ts`.)
3. **Two hatch previews look blank.** Concrete and Sand show white squares in the Fill list; their dots are too fine at that size.
4. **The fill toast reads "Hatch changed".** Name what changed: "Fill: Steel hatch".
5. **G05 holds five Cable Schedule rows.** A note, as Schneider does the same.

## Tests and checks

`test/custom-tables.test.ts` covers the run names, a rename and a short table going back to its plain name; `test/custom-tables-cli.test.ts` checks the issued PDF prints "Owner Equipment 1 of" and no brackets; `test/whole-set.test.ts` checks the first row's room. At 390 wide there is no sideways scroll (`d-phone-390.png`).
