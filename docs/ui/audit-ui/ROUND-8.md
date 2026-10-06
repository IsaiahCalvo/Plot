# UI and print audit, round 8

2026-10-06, on `claude/gallant-brahmagupta-12ilw6`. Round 7's Left list first, then the newest landings, then a fresh look at the whole printed set and the desk. Calls marked **made by Claude** are dated 2026-10-06, and Isaiah may overrule them (`docs/spec/v2/typicals-decisions.md`, "UI audit 8").

## How

- **Printed set.** The Sample School with a 300-row custom table (saved by `custom-table-look.mjs`), put in a throwaway jobs root in the worktree (`.jobs-audit8/`, deleted after) and issued with `plot job issue --paper 11x17`: 28 pages, rendered with PyMuPDF and compared with the Schneider guide.
- **Desk.** The built test site in Chromium at 1440 x 900 and 390 wide. Scripts: `audit-ui-8-look.mjs` (new: the whole set grid against the dock, split headers and paper tops, the split header's buttons, the closet card), `page-states-look.mjs`, `viewport-leftovers-look.mjs`, `custom-table-look.mjs`. No console errors.
- **Pictures** (`round-8/`): `d*` are desk shots, `p*` are print shots.

## Round 7's Left list

| # | Round 7 said | Now | Where | Picture |
|---|---|---|---|---|
| 1 | Whole set grid: the last row runs under the dock, L to T below the fold. | **Fixed.** Short Sections share a row; each still starts at its own letter, and a Section breaks across rows only when it is longer than a row. The row length is the one that shows the pages largest in the window left between the page tabs and the dock, and the opening fit keeps clear of both. The Sample School opens at 5 % with all 23 pages from y 68 to 792; the dock starts at 816. **Made by Claude.** | `shell/whole-set-layout.ts` (`sectionRows`, `sectionAcross`, `camToFitAll` with `Cover`), `shell/whole-set.ts` | `d00-whole-set-before.png`, `d01-whole-set-grid.png` |
| 2 | Split view: different header rows, papers at 236 and 291 px. | **Fixed.** A view pane's header is now the desk's floating page card (same spot, same 30 px height, same shadow), and its paper fits the way the desk's does, keeping the dock's strip. Both papers now start at 236 px. The pencil and the cross still work. A table pane starts under the card. **Made by Claude.** | `styles/split-view.css`, `sheet/split-pane.ts` (`fit`) | `d02-split-before.png`, `d02-split.png` |
| 3 | The closet card covers the page tabs when the typed-part form makes it tall. | **Fixed.** The card floats in the room under the page tabs and scrolls inside it. Its top is at 46 px; the tabs end at 38. | `sheet/closet-card.ts` | `d05-closet-card-typed.png` |
| 4 | The Equipment table is wider than the card; Model menus cut, sideways scroll. | **Fixed.** Fixed columns: the Model menu takes the width that is left; a long fixed model ("Middle Atlantic Closed Lockable W…") ends in "…" and shows its full name on hover. No sideways scroll, no menu cut. **Made by Claude.** | `styles/sheets-history.css`, `sheet/closet-equipment.ts` | `d05-closet-card-typed.png` |
| 5 | G05 holds five Cable Schedule rows. | **Note only**, as before. Schneider splits long schedules the same way. | | |

## The newest landings

| What | Verdict | Picture |
|---|---|---|
| Slice 13: Lock, Out of date, Compare, Detach | **Good.** The C01 tab wears the amber lock, the card says "Out of date. The job changed since you locked C01.", Compare clouds the two changed closets in red, Issue warns once per stale page with Show me and offers "Lock the 16 pages Plot draws that go out". One fix: the card's Lock, Update, Compare and Detach buttons sat 20 px right of the words above them; they now start at the same edge, like every button row in a card section. | `d06-c01-compare.png`, `d07-issue-locks.png` |
| Slice 17: custom tables | **Good** on the desk: paste, columns, Print, runs on to G08–G11, a split pane. On paper each page repeats the header with "(continued)". One mismatch is left (below): the title block names. | `d09-custom-table-split.png`, `p01-a03-custom-pages.png` |
| Viewport leftovers: shaped views, callouts, key plan as a view | **Good.** A notched view, a shape drawn point by point, a crossing shape refused ("The shape's edges cross. Draw it so no edge crosses another."), the callout box follows a pan and goes with undo. | `d08-callout.png` |
| Slice 18: hand wall and panel layouts | **Good.** Landed while this round ran; `hand-layout-look.mjs` passes on the merged branch. Plywood, a 12U rack with four boxes, an owner's typed part, the key and the current tables summing (7.50 A), drag with snap, a refused repeat tag, Delete and Ctrl+Z, reload, Move to G08, a panel layout on H03. One fix: the scale menu and its message wrote 1-1/2" = 1'-0" while the Sheet panel, title block and every other scale in Plot write 1 1/2" = 1'-0"; they now match. | `d10-hand-wall-layout.png`, `d11-hand-panel-scale.png` |

## Fixed: the fresh look

| What was wrong | Now | Where |
|---|---|---|
| The page card's state buttons (Lock, Update, Compare, Detach) started 20 px right of the words above. | They start where the words start. | `styles/page-card.css` |
| A hand layout's scale menu read 1-1/2" = 1'-0"; the Sheet panel beside it read 1 1/2" = 1'-0". | Both read 1 1/2" = 1'-0". The stored value is unchanged. | `document/hand-scale.ts` (`handScaleWords`), `sheet/hand-gear-stencil.ts`, `hand-gear-stencil-bind.ts` |

## Dead controls

None found. The split pane's pencil and cross were checked after the header move (`audit-ui-8-look.mjs`).

## Left, ranked by how much they cost the look

1. **Custom table page names don't match the set.** The Drawing List reads "G07 Owner Equipment", then "G08 Owner Equipment (2 of 5)". Every other run in the set reads "Cable Schedule 1 of 2", "2 of 2", with no brackets, and the first page says "1 of". Slice 17's ruling chose the brackets today, so this is left for that helper: name every page "Owner Equipment 1 of 5" … "5 of 5" unless he typed a title.
2. **The whole set's first row wears its names as chips on the pages** (A01 · Cover Page sits on the page's corner), while every later row has its name above the page. The first row only has 1.2 in of room above it. Give the first row the same room as the others.
3. **The view's number bubble and title touch the view's bottom handles** on B01 when the view is picked (`d08-callout.png`). Leave a few pixels between the frame and its title.
4. **The Equipment Stencil draws 1U rack gear as a bare line** (patch panels, switches, cable managers), so those tiles read like dividers. A small front-view box, as the racks have, would read as a part.
5. **G05 holds five Cable Schedule rows** after G04 fills. A note, as Schneider does the same.

## Tests and checks

`test/views-polish.test.ts` covers short Sections sharing a row and the Sample School fitting above the dock at more than 4 %; `test/whole-set.test.ts` follows the new grid. At 390 wide there is no sideways scroll (`d-phone-390.png`).
