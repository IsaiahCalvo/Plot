# UI audit, round 38

2026-10-14, on `claude/gallant-brahmagupta-12ilw6`. First round 37's Left items 2 to 4 (the phone Stencil sheet shrinking under a search, the category counts, and four History steps still named from code), then a fresh pass on the Issue dialog's look with several warning groups showing. Round 28 last looked at Issue with the Sample School, which shows one group; since then bughunt 35 and audit 36 added warnings, so this round opens a job mid-way (one draft out of the set, the set's own warnings, the folded Device rows). The Libraries tab is compared with Rayon's Blocks > Libraries (`docs/ui/build-v3/scroll-design-system/rayon-libraries-rest.png`; Rayon is not on this VM), and the words with `docs/ui/writing-rules.md`. Nothing printed changes. Set scale and the Calibrate card were left to bughunt 35. Calls marked **made by Claude** are dated 2026-10-14, and Isaiah may overrule them (`docs/spec/v2/typicals-decisions.md`, "UI audit 38").

## How I checked

- **A dev server** on a throwaway jobs root inside the worktree holding the Sample School and a "Messy" copy of it (`scripts/audit-ui-38-job.ts`: B02 out of the set). Driven by `scripts/audit-ui-38-look.mjs` at 1366 x 768, 1024 x 768 and 390 x 844 (touch). On the Stencil it searches Libraries for "desk" and "zzqx", clears it, then searches Blocks for "zzqx", measuring the sheet and the field each time. On C01 it drags a riser label, puts the labels back from the Closets pane, names B01's building, and sets the card reader's height and puts it back; then it reads History. Then it opens Issue and scrolls it top to foot. No page errors at any size, and no sideways scroll at 390. The "before" pictures ran the same script on round 37's code. Server restarted after each edit (it does not pick up edits on this VM); server and jobs folder deleted after.
- **Pictures** are in `round-38/`. `after-*` is after; `*-pair.png` shows before on the left (or top) and after on the right (or under) the red bar. `a*` History, `b*` Stencil, `c*` Issue. `scripts/audit-ui-38-pairs.py` makes the pairs.

## Round 37's Left list

| # | Round 37 said | Now | Where | Picture |
|---|---|---|---|---|
| 2 | On a phone, the Stencil sheet shrinks when a search finds nothing, so the search field drops about 240 px while you type. | **Fixed.** While a Stencil search holds words, the sheet keeps its full height (60% of the screen less the bottom bar), so the field stays at the same spot, 395 px down, for "desk", "zzqx" and cleared. The Blocks tab's search did the same (dropped 225 px) and is fixed by the same rule. With the field empty the sheet is as before. **Made by Claude.** | `styles/library.css` | `b-search-none-390-pair`, `b-blocks-none-390-pair`, `after-b-libraries-none-390` |
| 3 | The category counts do not follow the search: with "desk" typed, Furniture still says 20 while 4 cards show. Rayon shows no counts. | **Fixed by matching Rayon**: the Category column lists the names with no counts, as Rayon's does. A count that follows the search would be a second thing to read for each box, and Rayon leaves it out. The phone's chips never showed counts and are unchanged. **Made by Claude.** | `sheet/library-panel.ts`, `styles/library.css` | `b-categories-1366-pair`, `after-b-libraries-desk-1366`, `-1024`, `-390` |
| 4 | "Reset Mounting Height", "Set Sheet Building", "Move Riser Label", "Reset Riser Labels" are still named from the action. | **Fixed.** "Put the card reader back on 42 in" (the reset button's own words; a height off the door frame says so: "Put the REX motion sensor back on 4 in above the door frame"), "Set B01's building to North" or "Clear B01's building", "Move the To Cameras (Typ. of 3) label on the riser" (the label's own first line), "Put the riser labels back" (the Closets pane's button says "Put … back"). A name too long for the row shows whole on hover, as round 36 made it. **Made by Claude.** | `document/plain-step-names.ts` | `a-history-pair`, `after-a-history-1366` |
| 1, 5, 6 | L01's fail-secure sentence, B01's scale bar, title block Expand at 390 px, N01's pendant Ceiling Type, the Typicals panel on a phone, elevator Typicals, a panic-bar Typical, the Snap menu's F10 and F11, D01 "Camera" vs model, how a no-maker door counts on a panel, floor-change renumbering. | **Left**, as asked. | | |

## Fresh pass: the Issue dialog's look

### Found and fixed

- **The set's warnings sat under the heading "Sheets"**, though they are about cables, Typicals and plans ("CR-D-01-02 … is about 270 ft by Plot's estimate", "L01: A1's wording says fail secure …"). The other groups' heads say what they hold ("1 draft stays out of the PDF", "Device rows: 7 facts missing on 1 Device"). This one now says how many there are: "2 things to check" (or "1 thing to check"). **Made by Claude.** (`sheet/print-ui.ts`.) Picture: `c-issue-groups-1366-pair`.
- **Stacked warning groups stood 22 px apart**, while every other row in the dialog is 14 px from the next: each group kept both its margins plus the body's gap. Groups that follow one another now drop the second margin, so drafts, the set's warnings and Device rows sit 14 px apart, like the rows above them. One group alone is unchanged. **Made by Claude.** (`styles/panels.css`.) Picture: `c-issue-groups-1366-pair`.
- **A 4 px strip of the next row showed under Cancel and Issue PDF** when the warnings made the dialog scroll: the top of "Lock the 22 pages …" peeked between the foot and the dialog's bottom edge. The sticky foot was set for a 12 px bottom padding; the dialog's is 16 px. It now reaches the edge, and the buttons stay where they were. **Made by Claude.** (`styles/panels.css`.) Picture: `c-issue-foot-1366-pair`.

### Looked at and working

- **1366 and 1024**: the dialog is 400 wide and centred, title with close, Pages as a two-part switch, Paper as a read-only line, the groups in their tints (grey for the draft that stays out, amber for warnings), each "Show me" on the right of its line, the revision record, the lock row with its grey note, Advanced folded, and the page count with Cancel and Issue PDF pinned at the foot (`after-messy-c-issue-1366`, `-1024`, `after-c-issue-1366`).
- **390**: the dialog fills the width less 16 px a side; the long warnings wrap with "Show me" kept beside their first line; the foot stays in view and the body scrolls under it (`after-messy-c-issue-390`, `after-messy-c-issue-foot-390`).
- **Words**: the group leads and warnings read as plain sentences that start with the answer. L01's own sentence is left for Isaiah, as asked.

## Gates

- `tsc`: clean.
- Full vitest, one worker, after merging bughunt 35: 4277 passed, 3 skipped, none failed (422 files). New: `test/ui-audit-38.test.ts` (the four History names on the Sample School, the phone sheet's height rule, no category counts, the warnings group's head, the groups' spacing and the foot reaching the dialog's edge).
- `npm run test:walk`: 97 steps, 0 failures. `npm run test:rail`: 33 states at 1366 x 768, none scrolls.
- `npm run test:rebuild`: 25 of 25 pages match. `npm run site:build`: 37 files, 13.86 MB.

## Left, ranked by how much they cost

1. **L01's fail-secure sentence for A1** still waits on Isaiah. I recommend dropping it from A1's Typical, since A1 is fail safe.
2. **On a phone, the File drawer stays open behind the Issue dialog**, and its edge shows at the dialog's left side (`after-messy-c-issue-390`). I recommend closing the drawer when Issue opens from it.
3. **B01's floor plan art prints its own scale bar** (demo PDF), left as asked.
4. **Title block Expand at 390 px, N01's pendant Ceiling Type, the Typicals panel on a phone, elevator Typicals, a panic-bar Typical, the Snap menu's F10 and F11, D01 "Camera" vs model, how a no-maker door counts on a panel, floor-change renumbering**: left, as asked.
