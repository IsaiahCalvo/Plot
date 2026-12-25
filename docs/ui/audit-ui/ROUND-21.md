# UI and print audit, round 21

2026-10-07, on `claude/gallant-brahmagupta-12ilw6`. First Isaiah's two comments on Title block Expand, which the coordinator made top priority. Then round 20's Left list. Then a fresh look at pages and desk areas that rounds 18 to 20 did not cover. Plot is compared with the Schneider guide (`docs/design/schneider-guide/`, `tokens.json`) and with Rayon (`docs/ui/rayon-parity-audit.md`). Calls marked **made by Claude** are dated 2026-10-07, and Isaiah may overrule them (`docs/spec/v2/typicals-decisions.md`, "UI audit 21").

## How I checked

- **Printed set.** I wrote the Sample School to a throwaway jobs root inside the worktree (`scripts/audit-ui-19-job.ts`) and issued it with `plot job issue`. It is now 25 pages on 11x17. I measured type sizes and bubble rings per page with PyMuPDF and rendered pages with pdftoppm.
- **Desk.** I ran the dev server on the same root at 1440 x 900, 1280 x 800 and 390 x 844. Two scripts drive it:
  - `scripts/audit-ui-21-expand-fit.mjs` checks Title block Expand.
  - `scripts/audit-ui-21-text-size-look.mjs` checks a Text box's Size on the desk.
- **Pictures** are in `round-21/`: `after-d*` for the desk, `p*` for print.

## Fixed

### Isaiah's comments on Title block Expand

| He said | Now | Where | Picture |
|---|---|---|---|
| "Why is this so long? Can't you just get it to fit within the left and right rails?" Then: "I didn't ask for it to be in two rows. I just said have it fit between the rails." | **Fixed.** The big copy is always one strip, the Sheet's own shape. It scales down evenly so its whole width fits the canvas between the rails, centered with the same margin on each side. It never scrolls sideways, has no smallest size, and is never drawn above full size. The sideways wheel scroll is gone. Typing in place, the live link to the Sheet and the flight are unchanged. A first try split the copy into two rows below a readable size; Isaiah turned that down, so it is gone. | `title-block-expand-motion.ts` (`expandScale`), `title-block-expand-view.ts`, `title-block-expand.ts`, `styles/title-block-expand.css` | `after-d01-expand-1440`, `-1280`, `-390` |

Measured, with the canvas edges between the rails in brackets:

| Width | Card | Scale | Sideways scroll |
|---|---|---|---|
| 1440 | x 60 to 1160 (44 to 1176) | 0.49 | none |
| 1280 | x 60 to 1000 (44 to 1016) | 0.417 | none |
| 390 | x 16 to 374 (0 to 390) | 0.152 | none |

### Round 20's Left list

| # | Round 20 said | Now | Where | Picture |
|---|---|---|---|---|
| 2 | Every Text box and Callout prints at 4.47 pt, and nothing can change it. | **Fixed.** Text boxes and Callouts have a **Size**: on the Next shape panel while the Text or Callout tool is on, and in the Style section when one is picked. The tools start at **6.29 pt** on 11x17, Schneider's plan note. The list offers 4.5 to 24 pt, as they print on 11x17. Centering is now its own setting: a closet's tag stays centered, and every other box keeps its words on the left. A box drawn before keeps 4.47 pt until you pick a size. The box's height scales with the words. The desk and the PDF set the same size. The sample's two site notes now print at 6.29 pt on B02. **Made by Claude.** | `document/text-size.ts`, `shapes.ts` (`align`, Callout `sizePt`), `draw.ts`, `model.ts` (`setTextSize`), `print-shapes.ts`, `draw-ui.ts`, `tool-settings.ts`, `tool-paint-panel.ts`, `underlay-panel.ts`, `text-edit.ts`, `desk-tools.ts` (one line: the editor types at the tool's size) | `p02-b02-notes-tags-05` |
| 3 | L01's door details print at 4.00 pt. | **Fixed.** On a kind set three across, a third detail that would pull a Sheet of two under 5.04 pt starts the next Sheet. A tall detail takes the width its two halves need side by side. L01 (A1, A2) prints at **5.06 pt** and L02 (A3 alone, its halves side by side) at **5.31 pt**. A Sheet always holds at least two, so a set of tall details never becomes one Sheet each. The set is 25 pages. **Made by Claude.** | `detail-layout.ts` (`detailColumns` weighs each column stacked or cut in two; `detailSheetScale`, cached), `detail-sheets.ts` (`detailPages`) | `p03-l01-l02-19`, `p03-l01-l02-20` |
| 4 | Plan tags print at 5.3 to 5.6 pt, and long ones at 4.2 pt. | **Partly fixed.** <br>• **Font.** The "5.3 to 5.6 pt" was the old narrow face: Liberation Sans squeezed to 82 percent, which PyMuPDF reads as a smaller size. Plan tags and the narrow schedule type now print in **Liberation Sans Narrow**, Arial Narrow's metric twin. It is vendored with its licence in `vendor/liberation-narrow`: GPL v2 with the font exception that lets a PDF embed it. Widths are unchanged, so nothing moves. Tags read **6.19 pt**, the size a new job starts at; Schneider's are 6.29. <br>• **Bubbles.** No bubble prints under Schneider's **27 pt** at the default Tags size. The site plan's short tags drew 24.2 pt rings. <br>• **Long tags** still drop to the floor, 4.64 pt (see Left). **Made by Claude.** | `paper-fonts/liberation-narrow.ts` (from `scripts/typical-gen/paper-fonts.py`), `pdf-write.ts`, `print-lifted-text.ts`, `tag-bubble.ts` (`BUBBLE_MIN_DIAMETER_RATIO` 4.45) | `p04-b01-tags-narrow-04`, `p02-b02-notes-tags-05` |
| 5 | A Text box's words ignore the outline's opacity. | **Fixed.** The words take the outline's opacity on the desk (`--text-opacity`) and on the PDF (fill and stroke alpha graphics states, so the halo fades too). Words lifted off a page (Detach) do too. **Made by Claude.** | `print-shapes.ts`, `print-lifted-text.ts`, `draw-ui.ts`, `styles/draw.css` | |
| 1 | L01's fail-secure sentence. | **Waiting on Isaiah.** | | |
| 6 | Pendant cameras' Ceiling Type. | **Left blank**, as asked. | | |

## Fresh pass

### Found and fixed

- **The site plan's bubbles were smaller than the plan's**: 24.2 pt on B02 against 27.0 on B01. The diameter followed the Sheet's longest tags, so a Sheet of short tags drew the smallest ring. Now 27 pt on both (round 20's item 4, above).
- **Measured tag sizes were wrong in every audit before this one.** A face squeezed with `Tz` reads smaller than it is. With a real narrow face, PyMuPDF reads the size Plot sets.
- **The door paging rule cost 17 seconds the first time I built the sample.** Every edit laid every page out twice. A cache keyed on the drawings' hashes brought the build back to about 4 seconds (`detailSheetScale`).

### Looked at and working

- **B02 (site plan)** at 11x17: the notes, the tags and the callout sit clear of each other. **T01** prints its body words at 5.31 pt. On both, nothing of Plot's own prints under 5 pt except the long tags below.

### Found, not fixed (see Left)

- **G02 and G03's wall layouts:** rack unit numbers print at 3.37 and 3.81 pt (Schneider's are 5.04), and the trough and enclosure labels at 4.25 to 4.8 pt (Schneider's are 6.0). `wall-layout.md` lists this gap as "drawings are 28 % smaller". The rack and wall drawings are scaled to share one Sheet.
- **Long plan tags** ("DC-1-05 / See CR-1-05", "WAP-1-13") print at 4.64 and 5.84 pt. They drop to the floor (three quarters of the tag size) so that one long tag does not grow every bubble on the Sheet.
- **Text box words are bold.** Schneider sets plan notes in the regular face, as the Note: box now does.
- **A picked Text box's Width and Height (Modify) read in plan feet**, for example 71'-5 1/4" by 24'-9 3/8". A text box is sized on the paper, not in the building, so the numbers mean nothing to you (`d03-picked-text-12pt-1440`).

## Left, ranked by how much they cost

1. **L01's fail-secure sentence for A1** is waiting on Isaiah. I recommend dropping the sentence from A1's Typical, since A1 is fail safe.
2. **G02 and G03's words are 3.4 to 4.8 pt.** I recommend giving the rack elevation its own Sheet, as Schneider's G04 does, so the wall and the rack each print at his 5.14 and 5.63 pt per inch. That brings the U numbers to about 5 pt and the labels to 6 pt.
3. **Long tags at 4.64 pt.** I recommend letting a long tag's bubble grow on its own, up to 1.25 times the Sheet's ring, before its words shrink. Schneider's long tags keep 6.29 pt in a slightly larger ring.
4. **A Text box's Width and Height read in plan feet.** I recommend paper inches for Text boxes, Callouts and the Note: box, since they are sized on the paper.
5. **Text box words are bold.** I recommend a Bold toggle beside Size, off for new boxes, so a plan note matches the Note: box. Closet tags would stay bold.
6. **Title block Expand at 390 px** shows the strip at 15 percent, too small to read. That is what Isaiah asked for, and Plot is desktop first; I note it only.
7. **N01's Ceiling Type for pendant cameras** stays blank until a maker says.

## Overlaps with the other helpers

- **Right rail redesign** merged while this round ran. Its Style section still calls `textBackgroundRowHtml`, so the Size row (built in `underlay-panel.ts`) shows inside it. I made no rail chrome changes.
- **Handles v2**: I changed no handle code. `desk-tools.ts` got one line in `askShapeTextIn`, so a new box is typed at the tool's size.
- **Title block Expand**: this round replaced its scale and sideways scroll at Isaiah's word. Its ruling bullet now carries both of his quotes.
- **Green-the-branch** made the same fix to the rebuild proof's site plan reader (`scripts/agent-rebuild/rebuild-site.mjs`: read a note at its printed size) while this round ran. I kept its version, which also reads a callout's leader from any corner. It also gave `bughunt-1-left` the same 60 s budget.
- **Bug hunts**: the only shared file was `typicals-decisions.md`. Each conflict was merged by keeping both headings.
- **Failing mid-round on the head without this round**, so not this round's: `bughunt-7-left`, `whole-set` and `shell` (zoom range 30 against 8), and `viewport-owns-walk`. I checked each on the pushed head `a910f4f`. The other helpers had fixed them by the final merge, where the full suite is green. `test:walk`'s one failure is the right rail moving Duplicate Sheet behind More at phone width.

## Checks

- `test/ui-audit-21-text.test.ts` covers:
  - A tool's box saves 6.29 pt on the left and prints at 6.29 pt; an old box prints at 4.47 pt.
  - A closet tag saved with a size and no side stays centered.
  - `setTextSize` is one step for Text boxes and Callouts, keeps each box's side, grows the box, survives save and reopen, and refuses 500.
  - The Size list labels the plan note size, and the tool keeps the pick.
  - The words take the outline's opacity on the desk (`--text-opacity`) and on the PDF (`/GA400 gs` before the words).
- `test/ui-audit-21-expand.test.ts`: one strip scaled to the canvas's width with no smallest size; the card's `overflow: hidden`; no sideways wheel scroll. `title-block-expand-walk` also checks that the card sits inside the canvas with no sideways scroll.
- `test/ui-audit-21-doors.test.ts`: every door detail Sheet of the Sample School prints at 5.04 pt or more, with A1 and A2 on L01 and A3 on L02.
- Tests changed for this round:
  - 25 pages: `agent-cli-plan-text`.
  - Two door details to L01: `page-card`, `recipes-reconcile` (the note now follows A3), `schneider-fidelity-2` (A1, A2 and A5), `audit-ui-1` (a cut detail's halves share the top line).
  - The narrow face: `audit-ui-3`, `pdf-write`, `tag-bubble` (`100 Tz`).
  - 27 pt bubbles: `tag-bubble`, `schneider-fidelity-2` and `-3` (words 22 to 26 percent of the ring, against Schneider's 23).
  - Tests that build the sample get 60 s: `bughunt-2`, `bughunt-1-left`, `page-card`.
- `scripts/audit-ui-21-expand-fit.mjs` passes at 1440, 1280 and 390.
- `scripts/audit-ui-21-text-size-look.mjs` passes:
  - The Next shape panel shows "6.29 pt, plan note".
  - A drawn box is set at 18.3 paper px (13.72 canvas pt, the PDF's size).
  - Picked, its Style section reads "6.29 pt, plan note".
  - Choosing 12 pt sets 34.9 px.
  - No console errors.
- Gates on the final merged head (`93d3d11`):
  - tsc: clean.
  - Full vitest with one worker: 374 files passed, 3 skipped; 3939 tests passed, 3 skipped, 0 failed.
  - `npm run test:rebuild`: 25 of 25 pages match.
- Gates on the head one merge earlier (`1e98ffd`):
  - `npm run test:walk`: 97 steps, 1 failure, the right rail's Duplicate Sheet at phone width (above).
  - `npm run site:build`: done.
