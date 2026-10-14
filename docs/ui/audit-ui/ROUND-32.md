# UI audit, round 32

2026-10-14, on `claude/gallant-brahmagupta-12ilw6`. First round 31's Left item 2 (bare Section letters), then a fresh pass on the area least recently audited: the schedule docked under the plan, Patching Schedule first, with its Excel export, Find, More menu, a picked row and full width. Round 3 last looked closely at the docked grid; round 15 looked at the exports on paper only. The grid is compared with Rayon's bottom panels (`docs/ui/rayon-parity-audit.md`) and with Excel, the grid's model (frozen first column), and the words with `docs/ui/writing-rules.md`. Nothing printed changes this round. Calls marked **made by Claude** are dated 2026-10-14, and Isaiah may overrule them (`docs/spec/v2/typicals-decisions.md`, "UI audit 32").

## How I checked

- **A dev server** on a throwaway jobs root inside the worktree holding the Sample School (`scripts/audit-ui-19-job.ts`), driven by `scripts/audit-ui-32-look.mjs` at 1366 x 768 (a plan tab's menu and Add a Sheet with the Section list opened as a list box, since a closed list never shows in a picture; then the Patching, Camera and Door Schedules docked, the Patching grid scrolled all the way right, its More menu, Export .xlsx, Find with no match, a picked row, full width) and at 390 x 844 (a Sheet's `...` menu, the Patching Schedule and the same scroll). No page errors at either size, and no sideways scroll at 390. Restarted after each edit for the after pictures; server and jobs folder deleted after.
- **Pictures** are in `round-32/`. A plain name is before, `after-*` is after, and `*-pair.png` crops show before on top, after under the red bar. `a*` the Section lists, `b*` the docked schedules.

## Round 31's Left list

| # | Round 31 said | Now | Where | Picture |
|---|---|---|---|---|
| 2 | The Section list in the Sheet menu and in Add a Sheet shows bare letters (E, F, J, M…) for Sections with no title. | **Fixed.** A Section with no title reads "Section E", as the Sheets panel and a Section's menu already name it. Titled ones keep "D · Schedules". Both lists now come from one helper, so they can't drift apart. **Made by Claude.** | `sheet/sheet-manage.ts` (`sectionOptions`), `sheet-menu.ts`, `sheet-add.ts` | `a1-menu-sections-pair`, `a2-add-sections-pair`, `after-a3-phone-menu-390` |
| 1, 3, 4 | L01's fail-secure sentence, B01's scale bar, title block Expand at 390 px, N01's pendant Ceiling Type, the Typicals panel on a phone, elevator Typicals, a panic-bar Typical, the Snap menu's F10 and F11. | **Left**, as asked. | | |

## Fresh pass: the docked schedules

### Found and fixed

- **Scrolled sideways, the Patching Schedule lost its Tags.** The grid pins its first column and sets it in medium type, meant for Tag ("It and the row numbers stay put while the wide Patching Schedule scrolls sideways", `panels.css`). Once a job has a closet, the Patching Schedule puts Closet first, so Closet stayed put in medium gray and Tag slid under it, cut to "-01" and "5". Every row then said "MDF (120)" and nothing else. Excel's frozen first column, the model here, keeps the name. Now the Tag column is the key wherever it sits: it reads medium and stays put, and Closet scrolls under it. The Camera, Door and other grids don't change (Tag or the group is already first). At 390 px the Tag stays beside the row number while you scroll to Cable and Typical. **Made by Claude.** (`sheet/schedule-grid.ts` `keyColumnIndex`, `styles/panels.css`.) Pictures: `b-patching-docked-pair`, `b-patching-scrolled-390-pair`, `after-b-patching-scrolled-1366`.
- **Export said "Exported Patching Schedule"** and not the file it saved, so you didn't know what to look for in Downloads. It now names the file: "Exported Sample School Patching Schedule.xlsx", as a draft print names its PDF. The same goes for every schedule's Export. **Made by Claude.** (`main.ts`.) Picture: `b-patching-exported-pair`.

### Looked at and working

- **The dock's head** (`after-b-patching-docked-1366`): title, row count, Find, Full width, Print, Import .xlsx, Export .xlsx, More, Close. Hover words follow the rules ("Update rows from an Excel file, matched by Tag", "Save this schedule as an Excel file").
- **More** (`after-b-patching-more-1366`): Open in a pane, Copy as text, Paste from Excel…, Fill Locations from the plan, Apply the job's Excel.
- **Find** with no match (`after-b-patching-find-nothing-1366`): "Nothing matches "zzz". Try a tag like C-2-04, a room, or an IP."
- **A picked row** outlines its Device on the plan and opens its card on the right; the row wears the accent wash.
- **Full width** runs the band under both side panels and back.
- **Camera and Door Schedules** (`after-b-camera-docked-1366`, `after-b-door-docked-1366`): no header is cut, pick cells end clear of their arrows, a Typical set by hand wears the blue tint.
- **Phone** (`after-b-patching-docked-390`): the schedule fills the sheet, Print, Export and More fit the width.

### Found, not fixed (see Left)

- **The Selecting bar sits on the row above the pick.** Pick row 2 and the bar covers row 1's Description, Sheet and Location (`after-b-patching-row-picked-1366`). It is placed above the pick on purpose (slice 16), as on the plan.

## Gates

- `tsc`: clean.
- Full vitest, one worker: 4185 passed, 3 skipped, 1 failed. The one failure, `critique-8-walk` ("a dragged Marker stops at the frame's edge"), timed out at 8 s on a double-click into the Viewport while other helpers loaded the machine; it touches nothing this round changed and passes 2 of 2 run alone. New: `test/ui-audit-32.test.ts` (Section names, Closet before Tag and the pinned Tag, Export naming its file).
- `npm run test:walk`: 97 steps, 0 failures. `npm run test:rail`: 33 states at 1366 x 768, none scrolls.
- `npm run test:rebuild`: 25 of 25 pages match. `npm run site:build`: 37 files, 13.84 MB.

## Left, ranked by how much they cost

1. **L01's fail-secure sentence for A1** still waits on Isaiah. I recommend dropping it from A1's Typical, since A1 is fail safe.
2. **The Selecting bar over the row above a picked row** in a docked schedule. Consider putting it below the pick when the row above holds words, or at the dock's head.
3. **B01's floor plan art prints its own scale bar** (demo PDF), left as asked.
4. **Title block Expand at 390 px, N01's pendant Ceiling Type, the Typicals panel on a phone, elevator Typicals, a panic-bar Typical, the Snap menu's F10 and F11**: left, as asked.
