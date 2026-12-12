# UI audit, round 31

2026-10-14, on `claude/gallant-brahmagupta-12ilw6`. First round 30's Left items 2 to 4 (a picked door's menu, the Annotate prompts, the Text box sizes), then a fresh pass on the area least recently audited: the Sheet tabs, a Sheet's right-click menu, the Sheets panel, a Section's menu, Add a Sheet and renaming a tab. Rounds 9 to 11 last looked at the Sheets panel; no round had looked closely at the menu or the Add a Sheet card. The desk is compared with Rayon (`docs/ui/rayon-parity-audit.md`: "Page tabs. One tab per Sheet, plus +") and the house rules (`docs/ui/writing-rules.md`). Nothing printed changes this round. Calls marked **made by Claude** are dated 2026-10-14, and Isaiah may overrule them (`docs/spec/v2/typicals-decisions.md`, "UI audit 31").

## How I checked

- **A dev server** on a throwaway jobs root inside the worktree holding the Sample School (`scripts/audit-ui-19-job.ts`), driven by `scripts/audit-ui-31-look.mjs` (with `audit-ui-31-sheets.mjs`) at 1366 x 768 (draw a room, place a door, pick it, right-click it, hide its Layer; arm Dimension and Measure; arm Text box and read the Size list; right-click a tab, open the list of all Sheets, open +, double-click a tab, open the Sheets panel, a Section's menu and a row's menu) and at 390 x 844 (the Sheets list and a row's `...` menu). No page errors at either size, and no sideways scroll at 390. Restarted after each edit for the after pictures; server and jobs folder deleted after.
- **Pictures** are in `round-31/`. A plain name is before, `after-*` is after, and `*-pair.png` crops show before on top, after under the red bar. `a*` the door, `b*` Dimension and Measure, `c*` Text box, `d*` the Sheet tabs and panel at 1366, `e*` the phone.

## Round 30's Left list

| # | Round 30 said | Now | Where | Picture |
|---|---|---|---|---|
| 2 | With a door picked, the right-click menu offers Hide, Lock, Isolate and Move to Layer, which act on the Wall's Layer. | **Fixed** to match the panel, which shows the door's Layer as fixed words ("Openings"). The menu now says "Hide the Openings Layer" and "Lock the Openings Layer", and both act on that Layer. Isolate, Match Layer and Move to Layer are gone for a door: it can't leave Openings. Hiding it lets go of the door, so the Wall stays picked and the bar says "Selecting Wall". **Made by Claude.** | `sheet/context-menu.ts` | `a1-door-menu-pair`, `after-a2-door-hidden-1366` |
| 3 | Dimension and Measure say "Click the start point" and "Click the first point"; the draw tools say "Set". | **Fixed.** "Set the start point", "Set the end point or type a distance", "Set the first point", "Set the next point or press Done". Area: "Click inside a closed shape, or set the first point". "Click inside" stays, since it asks for a click, not a point. **Made by Claude.** | `sheet/annotate-state.ts` | `b1-dimension-armed-pair`, `b3-measure-armed-pair` |
| 4 | Text box Size reads 5.04, 6.29 and 9.96 pt. | **Fixed** in the words only: 4.5, 5, 6.3, 8, 10, 12, 18, 24 pt. Stored and printed sizes stay Schneider's. A size off the list (an old 4.47 pt box) keeps two places, so it never reads as the 4.5 pt choice. **Made by Claude.** | `document/text-size.ts` | `c1-text-armed-pair` |
| 1, 5, 6 | L01's fail-secure sentence, B01's scale bar, title block Expand at 390 px, N01's pendant Ceiling Type, the Typicals panel on a phone, elevator Typicals, a panic-bar Typical, the Snap menu's F10 and F11. | **Left**, as asked. | | |

## Fresh pass: the Sheet tabs and the Sheets panel

### Found and fixed

- **A Sheet's right-click menu asked for "Floor in the building" on every Sheet**, the Cover, the Legend and the Drawing List included. A page Plot makes has no floor, and the right panel already leaves Floor off it. The menu now follows the same rule (`isGeneratedPage`): plan Sheets and Sheets you draw keep the field. It also makes the menu shorter on a phone, where Delete sat under the fold. **Made by Claude.** (`sheet/sheet-menu.ts`.) Pictures: `d2-tab-menu-pair`, `e2-phone-sheet-menu-pair`, `after-d8-row-menu-1366`, `after-d9-plan-tab-menu-1366` (B02 keeps it).

### Looked at and working

- **The tabs** (`d1-tabs-1366`): one tab per Sheet, grouped under its Section letter, the open one shaded, with + and the list of all Sheets at the right end, as Rayon's page tabs. Hover names the Sheet. The strip scrolls and fades at its cut edge.
- **All Sheets** (`d3-tab-list-1366`): every Sheet as "A01 · Cover Page".
- **Add a Sheet** (`d5-add-card-1366`): Start with, Section, Floor in the building, Title with "Sheet B03" as the hint, Cancel and Add Sheet.
- **Rename** (`d6-tab-rename-1366`): a double-click turns the tab into a field.
- **The Sheets panel** (`d4-sheets-panel-1366`): Sections with a + each, the open Sheet shaded, long names cut with an ellipsis.
- **A Section's menu** (`d7-section-menu-1366`): Add Sheet, Renumber (off, with "The numbers already follow the order"), Number plan Sheets by floor (off).
- **Phone** (`e1-phone-sheets-390`, `e2-phone-sheet-menu-390`): the Sheets list and the row's `...` menu fit inside the width.

### Found, not fixed (see Left)

- **The Section list in the menu and in Add a Sheet shows bare letters** (E, F, J, M, P to S, U to Z) for Sections with no title. They work, but read like gaps beside "D · Schedules".

## Gates

- `tsc`: clean.
- Full vitest, one worker: 4174 passed, 3 skipped, none failed. New: `test/ui-audit-31.test.ts` (the door's Layer rows, Set in the Annotate prompts, the rounded sizes, no Floor on a page Plot makes). `test/ui-audit-21-text.test.ts` now expects "6.3 pt, plan note".
- `npm run test:walk`: 97 steps, 0 failures. `npm run test:rail`: 33 states at 1366 x 768, none scrolls.
- `npm run test:rebuild`: 25 of 25 pages match. `npm run site:build`: 37 files, 13.84 MB.

## Left, ranked by how much they cost

1. **L01's fail-secure sentence for A1** still waits on Isaiah. I recommend dropping it from A1's Typical, since A1 is fail safe.
2. **Bare Section letters** in the Sheet menu's and Add a Sheet's Section list. Consider "E · Empty" or listing only titled Sections plus "Another letter…".
3. **B01's floor plan art prints its own scale bar** (demo PDF), left as asked.
4. **Title block Expand at 390 px, N01's pendant Ceiling Type, the Typicals panel on a phone, elevator Typicals, a panic-bar Typical, the Snap menu's F10 and F11**: left, as asked.
