# UI audit, round 33

2026-10-14, on `claude/gallant-brahmagupta-12ilw6`. First round 32's Left item 2 (the Selecting bar over a docked schedule's rows), then a fresh pass on the area no round has looked at closely since round 22: the Project settings window (Name, Symbols and tags, Paper, Cable lengths), with bad values typed into it. The bar is compared with Rayon's (`docs/research/rayon-live-study.md`: a 38 px card right-aligned to the dock, off the content) and with the plan's own bar, the words with `docs/ui/writing-rules.md`. Nothing printed changes this round. Calls marked **made by Claude** are dated 2026-10-14, and Isaiah may overrule them (`docs/spec/v2/typicals-decisions.md`, "UI audit 33").

## How I checked

- **A dev server** on a throwaway jobs root inside the worktree holding the Sample School (`scripts/audit-ui-19-job.ts`), driven by `scripts/audit-ui-33-look.mjs` at 1366 x 768 (the Patching Schedule docked, rows 2 and 1 picked, the grid scrolled to the bottom, the dock between both panels, the Camera Schedule; then Project settings, with 0 in Symbols, 400 in Tags and an empty Name, each with Enter), at 1024 x 768 (the same rows, where the dock is narrower) and at 390 x 844 (the Patching Schedule scrolled down and right; the Project window). The script lists every word the bar sits over that you could see without it. No page errors at any size, and no sideways scroll at 390. Restarted after each edit for the after pictures; server and jobs folder deleted after.
- **Pictures** are in `round-33/`. A plain name is before, `after-*` is after, and `*-pair.png` crops show before on top, after under the red bar. `a*` the Selecting bar and the grid, `b*` Project settings.

## Round 32's Left list

| # | Round 32 said | Now | Where | Picture |
|---|---|---|---|---|
| 2 | In a docked schedule the Selecting bar sits on the row above the picked row and hides its words. | **Fixed.** Rayon puts its bar off the content, right-aligned to its dock. The plan keeps its bar by the pick, since there it floats over a drawing; a grid is all words, so any spot by the row hides one, above or below. The bar now sits in the schedule's head, right-aligned to its buttons. When the head is too narrow (the dock between both side panels, or 1024 wide), it sits under the buttons, past "Matches the plan.", and above the grid. Only when neither has room does it go back over the rows. It hides no words at 1366 or 1024, and it stays while the picked row scrolls away, since the row stays picked. **Made by Claude.** | `sheet/selection-bar.ts` (`headSlots`), `sheet/selection-bar-pick.ts` (`slotSpot`) | `a-bar-row2-pair`, `a-bar-camera-pair`, `a-bar-scrolled-pair`, `after-a-bar-wide-1366`, `after-a-bar-camera-1024` |
| 1, 3, 4 | L01's fail-secure sentence, B01's scale bar, title block Expand at 390 px, N01's pendant Ceiling Type, the Typicals panel on a phone, elevator Typicals, a panic-bar Typical, the Snap menu's F10 and F11. | **Left**, as asked. | | |

## Found on the way

- **The Patching Schedule's Closet header scrolled away with the rows.** Round 32 pinned Tag and let Closet scroll sideways under it, but its rule took Closet's header off the top as well. Scrolled down, the header row read "IDF 1 (110), IDF 1 (110), Tag, Description…": two rows' closet names where "Closet" belongs. At 390 the header sat 713 px above the grid. Now only Closet's rows give up the pin; its header stays at the top with the rest, and still scrolls sideways under Tag. **Made by Claude.** (`styles/panels.css`.) Picture: `a-bar-scrolled-pair`.

## Fresh pass: Project settings

### Found and fixed

- **A field stayed red with no words.** Type 0 in Symbols and press Enter: "Type a size above 0 inches." Then type 400 in Tags: Symbols goes back to 0.25, Tags says why it said no, and Symbols keeps its red ring with nothing under it. A section shows one note at a time, and taking the old note away left its field red. Also, an older refusal's 5 s timer could take the red off a newer refusal on the same field and leave its words. Now a field is red only while its words show. This is the same code as the right panel's fields, so they get it too. **Made by Claude.** (`shell/selection-panel.ts`, `refuse`.) Picture: `b-project-bad-pair`.

### Looked at and working

- **The window** (`after-b-project-1366`): "These are the same on every Sheet in this job." Two columns, 12 px words, 28 px fields, the unit inside each number field. Every hover word follows the rules ("How tall Device tags print on 11x17, in points", "Paper size for the whole set").
- **Refusals** say what to type and keep the old value: "A Project needs a name.", "Type a tag size from 3.1 to 11 pt. That is how tall tags print on 11x17, so it is still "6.19"."
- **The notes** under Symbol ink, Paper and Cable lengths answer first and use short words.
- **Phone**: the right panel and its windows are not on a phone (no phone features, 2026-10-02); the page has no sideways scroll.

## Gates

- `tsc`: clean.
- Full vitest, one worker: 4198 passed, 3 skipped, 0 failed (412 files). New: `test/ui-audit-33.test.ts` (where the bar goes in the head, under the buttons, or back by the rows; the Closet header's rule; the refusal's ring and words).
- `npm run test:walk`: 97 steps, 0 failures. `npm run test:rail`: 33 states at 1366 x 768, none scrolls.
- `npm run test:rebuild`: 25 of 25 pages match. `npm run site:build`: 37 files, 13.84 MB.

## Left, ranked by how much they cost

1. **L01's fail-secure sentence for A1** still waits on Isaiah. I recommend dropping it from A1's Typical, since A1 is fail safe.
2. **The Selecting bar in a split view pane's grid** still sits over the rows: the pane has no schedule head. Consider the pane's own title row, the same way.
3. **B01's floor plan art prints its own scale bar** (demo PDF), left as asked.
4. **Title block Expand at 390 px, N01's pendant Ceiling Type, the Typicals panel on a phone, elevator Typicals, a panic-bar Typical, the Snap menu's F10 and F11**: left, as asked.
